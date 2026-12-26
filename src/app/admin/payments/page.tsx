import React from 'react';
import { NpsHomeLauncher } from './NpsHomeLauncher';

export default function AdminPaymentsPage() {
  return (
    <div style={{ maxWidth: 760 }}>
      <div style={{ marginBottom: '1.75rem' }}>
        <div
          style={{
            fontSize: '0.72rem',
            letterSpacing: '0.09em',
            textTransform: 'uppercase',
            color: '#94a3b8',
            fontWeight: 700,
            marginBottom: '0.4rem',
          }}
        >
          Admin Only · Nepal Payment Solutions
        </div>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
          NPS Payment Home
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: '0.5rem', lineHeight: 1.5 }}>
          Opens the main NPS OnePG gateway page without a pre-selected instrument so every
          payment method (Khalti, Cards, Hamro Pay, Mobile Banking) is available. Only your
          admin account can access this page or submit without an instrument code.
        </p>
      </div>

      <NpsHomeLauncher />
    </div>
  );
}
