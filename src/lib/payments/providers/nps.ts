import crypto from 'crypto';
import { env } from '@/lib/env';
import {
  PaymentProvider,
  PaymentInitiationParams,
  PaymentInitiationResult,
  PaymentVerificationParams,
  PaymentVerificationResult,
} from '../types';
import {
  FALLBACK_NPS_INSTRUMENTS,
  type NPSInstrument,
} from '@/data/npsInstruments';

const INSTRUMENTS_CACHE_TTL_MS = 60 * 60 * 1000;
let cachedInstruments: { data: NPSInstrument[]; expiresAt: number } | null = null;

/**
 * Nepal Payment Solutions (NPS / OnePG Gateway) Provider Implementation
 * Official Developer Guidelines 2025 specification.
 */
export class NpsPaymentProvider implements PaymentProvider {
  id = 'nps' as const;
  name = 'Card / Bank Payment (Nepal Payment Solutions)';

  isEnabled(): boolean {
    return (
      env.NPS_ENABLED !== 'false' &&
      !!(
        env.NPS_MERCHANT_ID &&
        env.NPS_MERCHANT_NAME &&
        env.NPS_API_PASSWORD &&
        env.NPS_SECRET_KEY &&
        env.NPS_API_BASE_URL &&
        env.NPS_GATEWAY_URL
      )
    );
  }

  private getConfig() {
    const merchantId = env.NPS_MERCHANT_ID;
    const merchantName = env.NPS_MERCHANT_NAME;
    const apiPassword = env.NPS_API_PASSWORD;
    const secretKey = env.NPS_SECRET_KEY;
    const baseUrl = env.NPS_API_BASE_URL?.replace(/\/+$/, '');
    const gatewayUrl = env.NPS_GATEWAY_URL;

    if (!merchantId || !merchantName || !apiPassword || !secretKey || !baseUrl || !gatewayUrl) {
      throw new Error(
        'NPS payment gateway is not fully configured. Set NPS_MERCHANT_ID, NPS_MERCHANT_NAME, NPS_API_PASSWORD, NPS_SECRET_KEY, NPS_API_BASE_URL, and NPS_GATEWAY_URL.'
      );
    }

    return { merchantId, merchantName, apiPassword, secretKey, baseUrl, gatewayUrl };
  }

  private getBasicAuthHeader(merchantName: string, apiPassword: string): string {
    const creds = `${merchantName}:${apiPassword}`;
    return `Basic ${Buffer.from(creds).toString('base64')}`;
  }

  /**
   * Generates HMAC-SHA512 lowercase hex signature per NPS OnePG Specification
   */
  generateSignature(message: string, secretKey: string): string {
    const hmac = crypto.createHmac('sha512', secretKey);
    hmac.update(message, 'utf8');
    return hmac.digest('hex').toLowerCase();
  }

  /**
   * Generates gateway redirect form signature from alphabetically sorted non-empty fields
   */
  private generateGatewaySignature(
    fields: Record<string, string>,
    secretKey: string
  ): string {
    const sortedKeys = Object.keys(fields).sort();
    const concatenatedValues = sortedKeys.map((key) => fields[key]).join('');
    return this.generateSignature(concatenatedValues, secretKey);
  }

  /**
   * Fetches active payment instruments from NPS OnePG (cached for 1 hour)
   */
  async getPaymentInstruments(): Promise<{
    instruments: NPSInstrument[];
    source: 'live' | 'cache' | 'fallback';
  }> {
    if (cachedInstruments && Date.now() < cachedInstruments.expiresAt) {
      return { instruments: cachedInstruments.data, source: 'cache' };
    }

    try {
      const { merchantId, merchantName, apiPassword, secretKey, baseUrl } =
        this.getConfig();
      const signature = this.generateSignature(
        `${merchantId}${merchantName}`,
        secretKey
      );

      const response = await fetch(`${baseUrl}/GetPaymentInstrumentDetails`, {
        method: 'POST',
        headers: {
          Authorization: this.getBasicAuthHeader(merchantName, apiPassword),
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          MerchantId: merchantId,
          MerchantName: merchantName,
          Signature: signature,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        throw new Error(`NPS GetPaymentInstrumentDetails HTTP ${response.status}`);
      }

      const resData = await response.json();
      if (resData.code !== '0' || !Array.isArray(resData.data) || resData.data.length === 0) {
        throw new Error(resData.message || 'Empty NPS instrument list');
      }

      const instruments = resData.data as NPSInstrument[];
      cachedInstruments = {
        data: instruments,
        expiresAt: Date.now() + INSTRUMENTS_CACHE_TTL_MS,
      };
      return { instruments, source: 'live' };
    } catch (err) {
      console.warn('NPS getPaymentInstruments falling back to snapshot:', err);
      return { instruments: FALLBACK_NPS_INSTRUMENTS, source: 'fallback' };
    }
  }

  /**
   * Generates ProcessId and builds OnePG Gateway redirect parameters
   */
  async initiatePayment(params: PaymentInitiationParams): Promise<PaymentInitiationResult> {
    try {
      const { merchantId, merchantName, apiPassword, secretKey, baseUrl, gatewayUrl } =
        this.getConfig();

      const amountStr = Number(params.amount).toFixed(2);
      const merchantTxnId = params.orderReference;
      const instrumentCode = params.instrumentCode?.trim() || undefined;
      const transactionRemarks = `Deal Drip Store Order ${params.orderReference}`;

      // Signature: sorted keys (Amount, MerchantId, MerchantName, MerchantTxnId)
      const messageToSign = `${amountStr}${merchantId}${merchantName}${merchantTxnId}`;
      const signature = this.generateSignature(messageToSign, secretKey);

      const paymentId = `pay_nps_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Step 1: Call GetProcessId
      const processIdUrl = `${baseUrl}/GetProcessId`;
      const response = await fetch(processIdUrl, {
        method: 'POST',
        headers: {
          'Authorization': this.getBasicAuthHeader(merchantName, apiPassword),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          MerchantId: merchantId,
          MerchantName: merchantName,
          Amount: amountStr,
          MerchantTxnId: merchantTxnId,
          Signature: signature,
        }),
      });

      if (!response.ok) {
        throw new Error(`NPS GetProcessId HTTP error: ${response.status} ${response.statusText}`);
      }

      const resData = await response.json();

      if (resData.code !== '0' || !resData.data?.ProcessId) {
        const errorMsg =
          resData.errors?.[0]?.error_message ||
          resData.message ||
          'Failed to obtain OnePG ProcessId';
        throw new Error(`NPS Gateway error: ${errorMsg}`);
      }

      const processId = resData.data.ProcessId;

      // Form submission parameters for redirect to OnePG gateway
      const responseUrl = `${params.callbackBaseUrl}/api/payments/nps/response`;
      const signedFields: Record<string, string> = {
        Amount: amountStr,
        MerchantId: merchantId,
        MerchantName: merchantName,
        MerchantTxnId: merchantTxnId,
        ProcessId: processId,
        TransactionRemarks: transactionRemarks,
      };
      if (instrumentCode) {
        signedFields.InstrumentCode = instrumentCode;
      }

      const gatewaySignature = this.generateGatewaySignature(
        signedFields,
        secretKey
      );

      const formData: Record<string, string> = {
        MerchantId: merchantId,
        MerchantName: merchantName,
        Amount: amountStr,
        MerchantTxnId: merchantTxnId,
        ProcessId: processId,
        ...(instrumentCode ? { InstrumentCode: instrumentCode } : {}),
        TransactionRemarks: transactionRemarks,
        Signature: gatewaySignature,
        ResponseUrl: responseUrl,
      };

      return {
        success: true,
        paymentId,
        orderReference: params.orderReference,
        method: 'nps',
        status: 'pending',
        formAction: gatewayUrl,
        formData,
      };
    } catch (err: any) {
      console.error('NPS Payment Initiation failed:', err);
      return {
        success: false,
        paymentId: '',
        orderReference: params.orderReference,
        method: 'nps',
        status: 'failed',
        error: err.message || 'NPS Payment initiation failed',
      };
    }
  }

  /**
   * Authoritative transaction verification via CheckTransactionStatus
   */
  async verifyPayment(params: PaymentVerificationParams): Promise<PaymentVerificationResult> {
    try {
      const { merchantId, merchantName, apiPassword, secretKey, baseUrl } = this.getConfig();

      const merchantTxnId = params.orderReference;

      // Signature: sorted keys (MerchantId, MerchantName, MerchantTxnId)
      const messageToSign = `${merchantId}${merchantName}${merchantTxnId}`;
      const signature = this.generateSignature(messageToSign, secretKey);

      const statusUrl = `${baseUrl}/CheckTransactionStatus`;
      const response = await fetch(statusUrl, {
        method: 'POST',
        headers: {
          'Authorization': this.getBasicAuthHeader(merchantName, apiPassword),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          MerchantId: merchantId,
          MerchantName: merchantName,
          MerchantTxnId: merchantTxnId,
          Signature: signature,
        }),
      });

      if (!response.ok) {
        throw new Error(`NPS CheckTransactionStatus HTTP error: ${response.status}`);
      }

      const resData = await response.json();

      if (resData.code !== '0' || !resData.data) {
        return {
          success: false,
          orderReference: params.orderReference,
          paymentId: '',
          status: 'failed',
          amount: 0,
          error: resData.message || resData.errors?.[0]?.error_message || 'Transaction status check failed',
        };
      }

      const txData = resData.data;
      const statusStr = String(txData.Status || '').toLowerCase();
      const amount = Number(txData.Amount || 0);

      if (statusStr === 'success') {
        return {
          success: true,
          orderReference: params.orderReference,
          paymentId: `pay_nps_${txData.GatewayReferenceNo || Date.now()}`,
          status: 'paid',
          amount,
          providerTransactionId: txData.GatewayReferenceNo,
          providerReference: txData.ProcessId,
        };
      } else if (statusStr === 'pending') {
        return {
          success: true,
          orderReference: params.orderReference,
          paymentId: `pay_nps_${txData.GatewayReferenceNo || Date.now()}`,
          status: 'pending',
          amount,
          providerTransactionId: txData.GatewayReferenceNo,
        };
      } else {
        return {
          success: false,
          orderReference: params.orderReference,
          paymentId: '',
          status: 'failed',
          amount,
          error: txData.CbsMessage || 'Transaction failed or was declined',
        };
      }
    } catch (err: any) {
      console.error('NPS VerifyPayment Exception:', err);
      return {
        success: false,
        orderReference: params.orderReference,
        paymentId: '',
        status: 'failed',
        amount: 0,
        error: err.message || 'NPS verification inquiry failed',
      };
    }
  }

  async checkStatus(params: {
    orderReference: string;
    paymentId: string;
    amount: number;
  }): Promise<PaymentVerificationResult> {
    return await this.verifyPayment({
      orderReference: params.orderReference,
    });
  }
}

export const npsProvider = new NpsPaymentProvider();

