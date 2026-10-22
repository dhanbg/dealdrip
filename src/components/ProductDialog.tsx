'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  createStudioEnvironment,
  setupStudioLighting,
  createContactShadowMesh,
  calibrateModelMaterials,
} from '@/utils/studio3d';
import { useStore } from '@/context/StoreContext';
import { catalog, formatMoney, getPreviewUrl, getModelUrl } from '@/data/catalog';
import {
  Check,
  ShoppingBag,
  Truck,
  ShieldCheck,
  RotateCcw,
  Package,
  Layers,
  Info,
  Maximize2,
  X,
} from 'lucide-react';
import {
  setupSpeakerModel,
  applySpeakerVariant,
  setupBottleModel,
  applyBottleVariant,
  setupPremiumCableModel,
  applyPremiumCableVariant,
  setupBasicCableModel,
  applyBasicCableVariant,
} from '@/utils/modelVariants';

// Cache for loaded GLTF models to make reopen instantaneous
const modelCache = new Map<string, Promise<any>>();

function loadModelCached(file: string, dracoLoader: DRACOLoader) {
  if (!modelCache.has(file)) {
    const loader = new GLTFLoader().setDRACOLoader(dracoLoader);
    const promise = loader.loadAsync(`/assets/models/${file}.glb?v=3`).catch((err) => {
      modelCache.delete(file);
      throw err;
    });
    modelCache.set(file, promise);
  }
  return modelCache.get(file)!;
}

function normalizedModel(gltf: any, size = 3.3, productId?: string) {
  const content = gltf.scene.clone(true);

  if (productId === 'speaker') {
    setupSpeakerModel(content);
  } else if (productId === 'bottle') {
    setupBottleModel(content);
  } else if (productId === 'premium') {
    setupPremiumCableModel(content);
  } else if (productId === 'basic') {
    setupBasicCableModel(content);
  }

  content.traverse((child: any) => {
    if (child.isMesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m: any) => {
        if (!m) return;


        // Prevent Z-fighting and flickering on printed decals (Focusrite Scarlett Solo models, etc.)
        if (m.name && m.name.startsWith('Print:')) {
          m.polygonOffset = true;
          m.polygonOffsetFactor = -4.0;
          m.polygonOffsetUnits = -4.0;
          m.depthWrite = false;
          m.depthTest = true;
          m.needsUpdate = true;
        }
      });
    }

    // Physical bias for Focusrite Scarlett Solo 3rd Gen & 4th Gen decals to eliminate coplanar flickering:
    // 1. Top Focusrite logo: bias upward away from the red aluminium casing
    const isScarlettTopLogo =
      (child.name === 'Label - Focusrite' ||
        (child.material &&
          (Array.isArray(child.material) ? child.material : [child.material]).some(
            (m: any) => m?.name === 'Print: Focusrite'
          ))) &&
      child.position &&
      child.position.y > 40;

    // 2. Bottom labels (Focusrite Scarlett Solo, Gen label, USB power label): bias downward away from chassis and sticker
    const isScarlettBottomLabel =
      child.position &&
      child.position.y < 10 &&
      ((child.name &&
        (child.name === 'Label - Focusrite Scarlett Solo' ||
          child.name.includes('Generation') ||
          child.name.includes('USB power') ||
          child.name.includes('USB bus powered') ||
          child.name.includes('5V DC'))) ||
        (child.material &&
          (Array.isArray(child.material) ? child.material : [child.material]).some(
            (m: any) =>
              m?.name === 'Print: Focusrite Scarlett Solo' ||
              (m?.name && m.name.includes('Generation')) ||
              (m?.name && m.name.includes('USB')) ||
              (m?.name && m.name.includes('5V DC'))
          )));

    if (isScarlettTopLogo) {
      child.position.y += 0.06;
    } else if (isScarlettBottomLabel) {
      child.position.y -= 0.06;
    }

    // 3. Underside technical label / sticker: slight bias downward to prevent coplanar fighting with casing
    if (
      child.name &&
      child.position &&
      (child.name === 'Underside technical label' ||
        child.name === 'Underside identification sticker')
    ) {
      child.position.y -= 0.02;
      if (child.material) {
        const smats = Array.isArray(child.material) ? child.material : [child.material];
        smats.forEach((sm: any) => {
          if (sm) {
            sm.polygonOffset = true;
            sm.polygonOffsetFactor = -2.0;
            sm.polygonOffsetUnits = -2.0;
            sm.needsUpdate = true;
          }
        });
      }
    }
  });

  content.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(content);
  const center = box.getCenter(new THREE.Vector3());
  const dimensions = box.getSize(new THREE.Vector3());
  content.position.sub(center);

  const scale = size / Math.max(dimensions.x, dimensions.y, dimensions.z);
  const normalizer = new THREE.Group();
  normalizer.add(content);
  normalizer.scale.setScalar(scale);

  // Calibrate PBR materials
  calibrateModelMaterials(content);

  // Grounding contact shadow directly underneath the product base
  const bottomY = (-dimensions.y / 2) * scale;
  const shadowWidth = Math.max(dimensions.x * scale * 1.35, 1.4);
  const shadowDepth = Math.max(dimensions.z * scale * 1.35, 1.4);
  const shadowMesh = createContactShadowMesh(shadowWidth, shadowDepth, 0.82);
  shadowMesh.position.set(0, bottomY + 0.005, 0);

  const modelContainer = new THREE.Group();
  modelContainer.add(normalizer);

  const group = new THREE.Group();
  group.add(shadowMesh);
  group.add(modelContainer);

  return { group, modelContainer, normalizer, shadowMesh, content, animations: gltf.animations };
}

function getProductInitialRotation(productId: string) {
  if (productId === 'speaker') return { x: 0.10, y: -0.06 };
  if (productId.startsWith('scarlett')) return { x: 0.08, y: 0.0 };
  if (productId === 'keyboard') return { x: 0.32, y: 0.0 };
  if (productId === 'bottle') return { x: 0.0, y: 0.0 };
  return { x: 0.08, y: 0.0 };
}

export function ProductDialog() {
  const {
    quickviewProduct,
    quickviewVariantId,
    closeQuickview,
    addToBag,
    speakerVariant,
    setSpeakerVariant,
  } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [modelStatus, setModelStatus] = useState('Loading your closer look…');
  const [modelReady, setModelReady] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('black');
  const [activeTab, setActiveTab] = useState<'overview' | 'specs'>('overview');
  const [justAdded, setJustAdded] = useState(false);
  const selectedVariantRef = useRef<string>(selectedVariantId);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef({ x: 0.12, y: -0.15 });
  const animFrameRef = useRef<number | null>(null);
  const currentModelRef = useRef<any>(null);

  useEffect(() => {
    selectedVariantRef.current = selectedVariantId;
  }, [selectedVariantId]);

  const prevProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (quickviewProduct) {
      const isNewProduct = prevProductIdRef.current !== quickviewProduct.id;
      prevProductIdRef.current = quickviewProduct.id;

      if (isNewProduct) {
        setQuantity(1);
        setModelStatus('Loading your closer look…');
        setModelReady(false);
        currentModelRef.current = null;

        const initVariant =
          quickviewProduct.id === 'speaker'
            ? (quickviewVariantId as 'black' | 'white') || speakerVariant || 'black'
            : quickviewVariantId ||
              quickviewProduct.defaultVariant ||
              quickviewProduct.variants?.[0]?.id ||
              'lavender';
        setSelectedVariantId(initVariant);

        const initRot = getProductInitialRotation(quickviewProduct.id);
        rotationRef.current = { x: initRot.x, y: initRot.y };
      }

      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') closeQuickview();
      };
      window.addEventListener('keydown', handleKeyDown);

      return () => {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    } else {
      prevProductIdRef.current = null;
    }
  }, [quickviewProduct, quickviewVariantId, closeQuickview]);

  // Keep speaker and bottle 3D materials synchronized with selected variant
  useEffect(() => {
    if (currentModelRef.current) {
      if (quickviewProduct?.id === 'speaker') {
        applySpeakerVariant(currentModelRef.current.group, selectedVariantId as 'black' | 'white');
      } else if (quickviewProduct?.id === 'bottle') {
        applyBottleVariant(currentModelRef.current.group, selectedVariantId);
      } else if (quickviewProduct?.id === 'premium') {
        applyPremiumCableVariant(currentModelRef.current.group, selectedVariantId);
      } else if (quickviewProduct?.id === 'basic') {
        applyBasicCableVariant(currentModelRef.current.group, selectedVariantId);
      }
    }
  }, [selectedVariantId, quickviewProduct]);

  // Three.js 3D stage setup for modal
  useEffect(() => {
    if (!quickviewProduct || !canvasRef.current) return;

    let active = true;
    const canvas = canvasRef.current;
    let renderer: THREE.WebGLRenderer | null = null;
    let envTexture: THREE.Texture | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.setClearColor(0x1a1e28, 1);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
      camera.position.set(0, 0, 7.3);
      camera.lookAt(0, 0, 0);

      // Studio HDRI environment reflection map
      const envTexture = createStudioEnvironment(renderer);
      scene.environment = envTexture;

      // Realistic 4-point studio lighting rig
      setupStudioLighting(scene, false);

      let currentModel: any = null;

      const resize = () => {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        renderer?.setSize(rect.width, rect.height, false);
        camera.aspect = rect.width / rect.height;
        camera.updateProjectionMatrix();
      };

      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
      resize();

      const draco = new DRACOLoader().setDecoderPath('/assets/draco/').setWorkerLimit(2);

      if (quickviewProduct.id === 'keyboard') {
        Promise.all([
          loadModelCached('twolf-tf200-keyboard-web', draco),
          loadModelCached('mouse-web', draco),
        ])
          .then(([keyboardGltf, mouseGltf]) => {
            if (!active) return;
            const comboGroup = new THREE.Group();

            const kModel = normalizedModel(keyboardGltf, 2.9);
            kModel.group.position.set(-0.45, 0, -0.05);
            comboGroup.add(kModel.group);

            const mModel = normalizedModel(mouseGltf, 1.05);
            mModel.group.position.set(1.5, -0.04, 0.35);
            comboGroup.add(mModel.group);

            const initRot = getProductInitialRotation(quickviewProduct.id);
            comboGroup.rotation.set(initRot.x, initRot.y, 0);
            scene.add(comboGroup);
            currentModel = {
              group: comboGroup,
              modelContainer: comboGroup,
              content: comboGroup,
              animations: [],
            };
            setModelReady(true);
            setModelStatus('');
          })
          .catch(() => {
            if (!active) return;
            setModelStatus('3D preview unavailable. Product image shown.');
          });
      } else {
        loadModelCached(quickviewProduct.file, draco)
          .then((gltf) => {
            if (!active) return;
            const modelSize = quickviewProduct.id === 'speaker' ? 2.4 : 3.3;
            currentModel = normalizedModel(gltf, modelSize, quickviewProduct.id);
            if (quickviewProduct.id === 'speaker') {
              applySpeakerVariant(
                currentModel.group,
                (selectedVariantRef.current || 'black') as 'black' | 'white'
              );
            } else if (quickviewProduct.id === 'bottle') {
              applyBottleVariant(
                currentModel.group,
                selectedVariantRef.current || 'sage'
              );
            } else if (quickviewProduct.id === 'premium') {
              applyPremiumCableVariant(
                currentModel.group,
                selectedVariantRef.current || 'lavender'
              );
            } else if (quickviewProduct.id === 'basic') {
              applyBasicCableVariant(
                currentModel.group,
                selectedVariantRef.current || 'green'
              );
            }
            currentModelRef.current = currentModel;
            const initRot = getProductInitialRotation(quickviewProduct.id);
            rotationRef.current = { x: initRot.x, y: initRot.y };
            if (currentModel.modelContainer) {
              currentModel.modelContainer.rotation.set(initRot.x, initRot.y, 0);
            } else {
              currentModel.group.rotation.set(initRot.x, initRot.y, 0);
            }
            if (currentModel.shadowMesh) {
              currentModel.shadowMesh.rotation.set(-Math.PI / 2, 0, -initRot.y);
            }
            scene.add(currentModel.group);
            setModelReady(true);
            setModelStatus('');
          })
          .catch(() => {
            if (!active) return;
            setModelStatus('3D preview unavailable. Product image shown.');
          });
      }

      // Pointer drag interaction with vertical scroll preservation
      let down = false;
      let startX = 0;
      let startY = 0;
      let lastX = 0;
      let lastY = 0;
      let isHorizontalDrag = false;
      let isVerticalScroll = false;

      const onPointerDown = (e: PointerEvent) => {
        down = true;
        startX = e.clientX;
        startY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
        isHorizontalDrag = false;
        isVerticalScroll = false;
        if (e.pointerType !== 'touch') {
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {}
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!down) return;
        const totalDx = e.clientX - startX;
        const totalDy = e.clientY - startY;

        if (e.pointerType === 'touch') {
          // If vertical gesture, release immediately so native modal scroll is 100% natural
          if (!isHorizontalDrag && Math.abs(totalDy) > 6 && Math.abs(totalDy) >= Math.abs(totalDx)) {
            isVerticalScroll = true;
            down = false;
            return;
          }
          if (!isVerticalScroll && Math.abs(totalDx) > 8 && Math.abs(totalDx) > Math.abs(totalDy)) {
            isHorizontalDrag = true;
          }
          if (!isHorizontalDrag) return;
          if (e.cancelable) e.preventDefault();
        }

        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        rotationRef.current.y += dx * 0.008;
        rotationRef.current.x = THREE.MathUtils.clamp(
          rotationRef.current.x + dy * 0.004,
          -0.55,
          0.6
        );
        lastX = e.clientX;
        lastY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        down = false;
        isHorizontalDrag = false;
        isVerticalScroll = false;
        try {
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch {}
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault();
          if (e.key === 'ArrowLeft') rotationRef.current.y -= 0.15;
          if (e.key === 'ArrowRight') rotationRef.current.y += 0.15;
          if (e.key === 'ArrowUp') rotationRef.current.x -= 0.1;
          if (e.key === 'ArrowDown') rotationRef.current.x += 0.1;
        }
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('keydown', onKeyDown);

      // Render loop
      const render = () => {
        if (!active) return;
        if (currentModel) {
          const rx = rotationRef.current.x;
          const ry = rotationRef.current.y;
          if (currentModel.modelContainer) {
            currentModel.modelContainer.rotation.set(rx, ry, 0);
          } else {
            currentModel.group.rotation.set(rx, ry, 0);
          }
          if (currentModel.shadowMesh) {
            currentModel.shadowMesh.rotation.set(-Math.PI / 2, 0, -ry);
          }
        }
        renderer?.render(scene, camera);
        animFrameRef.current = requestAnimationFrame(render);
      };
      animFrameRef.current = requestAnimationFrame(render);

      return () => {
        active = false;
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        resizeObserver.disconnect();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('keydown', onKeyDown);
        renderer?.dispose();
        draco.dispose();
      };
    } catch {
      setModelStatus('3D preview unavailable. Product image shown.');
    }
  }, [quickviewProduct]);

  if (!quickviewProduct) return null;

  const objectIndex =
    'OBJECT ' + String(catalog.indexOf(quickviewProduct) + 1).padStart(2, '0');

  const handleSelectVariant = (variantId: string) => {
    setSelectedVariantId(variantId);
    if (quickviewProduct?.id === 'speaker') {
      setSpeakerVariant(variantId as 'black' | 'white');
      if (currentModelRef.current) {
        applySpeakerVariant(currentModelRef.current.group, variantId as 'black' | 'white');
      }
    } else if (quickviewProduct?.id === 'bottle') {
      if (currentModelRef.current) {
        applyBottleVariant(currentModelRef.current.group, variantId);
      }
    } else if (quickviewProduct?.id === 'premium') {
      if (currentModelRef.current) {
        applyPremiumCableVariant(currentModelRef.current.group, variantId);
      }
    } else if (quickviewProduct?.id === 'basic') {
      if (currentModelRef.current) {
        applyBasicCableVariant(currentModelRef.current.group, variantId);
      }
    }
  };

  const handleAdd = () => {
    addToBag(quickviewProduct.id, quantity, selectedVariantId);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const currentFinishName =
    quickviewProduct.variants?.find((v) => v.id === selectedVariantId)?.name ||
    quickviewProduct.finish;

  return (
    <div
      className="dialog-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeQuickview();
      }}
    >
      <div
        className="product-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <button
          type="button"
          className="dialog-close icon-button"
          onClick={closeQuickview}
          aria-label="Close product details"
        >
          <X size={20} strokeWidth={2.2} />
        </button>

        <div className="modal-visual">
          <span className="modal-object-index">{objectIndex}</span>
          <img
            id="modal-poster"
            src={getPreviewUrl(quickviewProduct, selectedVariantId)}
            alt={quickviewProduct.name}
            style={{ display: modelReady ? 'none' : 'block' }}
          />
          <canvas
            ref={canvasRef}
            id="modal-canvas"
            tabIndex={0}
            role="img"
            aria-label="3D product. Drag or use arrow keys to rotate."
            style={{ opacity: modelReady ? 1 : 0, transition: 'opacity 0.4s ease' }}
          />
          <div className="modal-drag-hint">
            Swipe or drag to rotate <span>·</span> Interactive 3D
          </div>
          {modelStatus && <div className="model-status">{modelStatus}</div>}
        </div>

        <div className="modal-info">
          <div className="modal-header-section">
            <span className="eyebrow" id="modal-category">
              {quickviewProduct.category}
            </span>
            <h2 id="modal-title">{quickviewProduct.name}</h2>
            <p className="modal-price">{formatMoney(quickviewProduct.price)}</p>
          </div>

          <div className="finish-label">
            <span>Selected Finish</span>
            <span id="modal-finish">{currentFinishName}</span>
          </div>

          {quickviewProduct.variants && quickviewProduct.variants.length > 0 ? (
            <div className="variant-options" role="radiogroup" aria-label="Select color finish">
              {quickviewProduct.variants.map((v) => {
                const isSelected = selectedVariantId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`variant-pill-button ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectVariant(v.id)}
                  >
                    <span
                      className="variant-pill-swatch"
                      style={{
                        background: v.color,
                        boxShadow:
                          v.id === 'white'
                            ? 'inset 0 0 0 1px rgba(255, 255, 255, 0.4), 0 0 0 1px rgba(0, 0, 0, 0.35)'
                            : undefined,
                      }}
                    />
                    <span className="variant-pill-label">{v.name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="finish-swatch"
              style={{ background: quickviewProduct.color }}
              title={currentFinishName}
            />
          )}

          {/* Details & Specs Tab Bar */}
          <div className="modal-tabs" role="tablist" aria-label="Product details view">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`modal-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Overview & Features
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'specs'}
              className={`modal-tab-btn ${activeTab === 'specs' ? 'active' : ''}`}
              onClick={() => setActiveTab('specs')}
            >
              Specifications & Info
            </button>
          </div>

          {activeTab === 'overview' ? (
            <div className="modal-tab-content">
              <p id="modal-description" className="modal-desc-text">
                {quickviewProduct.description}
              </p>

              <ul id="modal-features" className="modal-features-list">
                {quickviewProduct.features.map((f, i) => (
                  <li key={i}>
                    <Check size={16} className="feature-check-icon" strokeWidth={2.5} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="modal-tab-content modal-specs-container">
              {quickviewProduct.specs && quickviewProduct.specs.length > 0 && (
                <div className="specs-table" role="table" aria-label="Product specifications">
                  {quickviewProduct.specs.map((item, i) => (
                    <div key={i} className="specs-row" role="row">
                      <span className="specs-label" role="rowheader">{item.label}</span>
                      <span className="specs-val" role="cell">{item.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {quickviewProduct.dimensions && (
                <div className="specs-group">
                  <span className="specs-group-title">Dimensions & Form</span>
                  <p className="specs-group-desc">{quickviewProduct.dimensions}</p>
                </div>
              )}

              {quickviewProduct.compatibility && (
                <div className="specs-group">
                  <span className="specs-group-title">Compatibility</span>
                  <p className="specs-group-desc">{quickviewProduct.compatibility}</p>
                </div>
              )}

              {quickviewProduct.includedAccessories && (
                <div className="specs-group">
                  <span className="specs-group-title">In the Box</span>
                  <ul className="specs-accessories-list">
                    {quickviewProduct.includedAccessories.map((acc, i) => (
                      <li key={i}>{acc}</li>
                    ))}
                  </ul>
                </div>
              )}

              {quickviewProduct.warranty && (
                <div className="specs-group">
                  <span className="specs-group-title">Warranty Coverage</span>
                  <p className="specs-group-desc">{quickviewProduct.warranty}</p>
                </div>
              )}
            </div>
          )}

          {/* Genuine Trust Assurances */}
          <div className="modal-trust-bar">
            <div className="trust-pill">
              <Truck size={17} className="trust-icon" strokeWidth={2} />
              <div>
                <strong>Nepal-Wide Shipping</strong>
                <span>Cash on Delivery available</span>
              </div>
            </div>
            <div className="trust-pill">
              <ShieldCheck size={17} className="trust-icon" strokeWidth={2} />
              <div>
                <strong>Genuine Hardware</strong>
                <span>{quickviewProduct.warranty || 'Verified authentic'}</span>
              </div>
            </div>
            <div className="trust-pill">
              <RotateCcw size={17} className="trust-icon" strokeWidth={2} />
              <div>
                <strong>Defect Protection</strong>
                <span>Inspect package on delivery</span>
              </div>
            </div>
          </div>

          {/* Purchase Controls */}
          <div className="buy-controls">
            <div className="quantity-picker" role="group" aria-label="Adjust quantity">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
              >
                −
              </button>
              <output aria-label="Quantity">{quantity}</output>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                aria-label="Increase quantity"
                disabled={quantity >= 99}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className={`button button-lime modal-add-btn ${justAdded ? 'is-added' : ''}`}
              onClick={handleAdd}
              aria-label={justAdded ? 'Added to bag' : `Add ${quantity} to bag`}
            >
              {justAdded ? (
                <>
                  <Check size={18} strokeWidth={2.5} />
                  <span>Added to bag ✓</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={18} strokeWidth={2} />
                  <span>Add to bag ({formatMoney(quickviewProduct.price * quantity)})</span>
                </>
              )}
            </button>
          </div>

          <div className="modal-bottom-note">
            Curated hardware by Deal Drip. Delivered across all 7 provinces of Nepal.
          </div>
        </div>

        {/* Sticky Mobile Purchase Bar */}
        <div className="modal-sticky-bar">
          <div className="sticky-bar-info">
            <span className="sticky-bar-name">{quickviewProduct.name}</span>
            <div className="sticky-bar-meta">
              <span className="sticky-bar-price">{formatMoney(quickviewProduct.price * quantity)}</span>
              {currentFinishName && <span className="sticky-bar-finish"> · {currentFinishName}</span>}
              {quantity > 1 && <span className="sticky-bar-qty"> · Qty {quantity}</span>}
            </div>
          </div>
          <button
            type="button"
            className={`button button-lime sticky-bar-btn ${justAdded ? 'is-added' : ''}`}
            onClick={handleAdd}
            aria-label={justAdded ? 'Added to bag' : `Add ${quantity} to bag`}
          >
            {justAdded ? (
              <>
                <Check size={16} strokeWidth={2.5} />
                <span>Added ✓</span>
              </>
            ) : (
              <>
                <ShoppingBag size={16} strokeWidth={2} />
                <span>Add to bag</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
