import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { PRODUCTS } from '../data/products';

const DEFAULT_FALLBACK_IMAGE = '/assets/images/items/Icon 6x3 m Gazebo Hire-2-1024x1024.webp';

function sanitizeProductForConvex(prod) {
  const price = Number(prod.priceAUD) || 50;
  const rawImages = Array.isArray(prod.images)
    ? prod.images.map(s => String(s || '').trim()).filter(Boolean)
    : [];
  const primaryImage = String(prod.image || rawImages[0] || DEFAULT_FALLBACK_IMAGE);
  const cleanImages = rawImages.length > 0
    ? Array.from(new Set(rawImages)).slice(0, 5)
    : [primaryImage];
  return {
    id: String(prod.id || `icon-${Date.now().toString().slice(-4)}`),
    name: String(prod.name || 'Event Equipment').trim(),
    category: String(prod.category || 'gazebo'),
    categoryLabel: String(prod.categoryLabel || 'Gazebo'),
    priceAUD: price,
    priceINR: Number(prod.priceINR) || Math.round(price / 0.0185),
    originalAUD: Number(prod.originalAUD) || Math.round(price * 1.25),
    discount: String(prod.discount || '-20%'),
    rating: Number(prod.rating) || 5.0,
    reviewsCount: Number(prod.reviewsCount) || 1,
    badge: String(prod.badge || 'Popular Hire'),
    badgeType: String(prod.badgeType || 'badge-gold'),
    image: cleanImages[0],
    images: cleanImages,
    description: String(prod.description || 'Commercial-grade party hire equipment maintained in pristine condition in our Brisbane warehouse.'),
    origin: String(prod.origin || 'Icon Warehouse Hub · Murrumba Downs QLD'),
    material: String(prod.material || 'Commercial Heavy-Duty Specification'),
    dimensions: String(prod.dimensions || 'Commercial Event Spec'),
    hirePeriod: String(prod.hirePeriod || '1–3 Days Hire'),
    bondAUD: Number(prod.bondAUD) || 50,
    stock: typeof prod.stock === 'number' && !Number.isNaN(prod.stock) ? Math.max(0, Math.round(prod.stock)) : (parseInt(prod.stock, 10) || 5),
    sku: String(prod.sku || `IPH-AU-${Math.floor(100 + Math.random() * 900)}`),
    pills: Array.isArray(prod.pills) ? prod.pills.map(String) : [String(prod.categoryLabel || 'Event Hire'), 'Brisbane Warehouse']
  };
}

// 1. Hook used when Convex Cloud URL is connected via Vercel
export function useConvexStore(initialProducts = PRODUCTS, onToast) {
  const convexItems = useQuery(api.products?.list || 'products:list');
  const addMutation = useMutation(api.products?.add || 'products:add');
  const updateMutation = useMutation(api.products?.update || 'products:update');
  const removeMutation = useMutation(api.products?.remove || 'products:remove');
  const updateStockMutation = useMutation(api.products?.updateStock || 'products:updateStock');
  const seedMutation = useMutation(api.products?.seedDefault || 'products:seedDefault');
  const resetMutation = useMutation(api.products?.resetToDefaults || 'products:resetToDefaults');

  const hasSeededRef = useRef(false);
  const [optimisticDeletedIds, setOptimisticDeletedIds] = useState(() => new Set());
  const [optimisticAddedItems, setOptimisticAddedItems] = useState([]);

  // Auto-seed default products into Convex on very first deployment ONLY
  useEffect(() => {
    if (!convexItems || !Array.isArray(convexItems)) return;

    if (convexItems.length > 0) {
      try {
        localStorage.setItem('icon_catalog_initialized', 'true');
      } catch {}
      return;
    }

    let isInitialized = false;
    try {
      isInitialized = localStorage.getItem('icon_catalog_initialized') === 'true';
    } catch {}

    if (!isInitialized && !hasSeededRef.current && typeof seedMutation === 'function') {
      hasSeededRef.current = true;
      try {
        localStorage.setItem('icon_catalog_initialized', 'true');
      } catch {}
      seedMutation({ initialProducts })
        .then(() => {
          onToast?.('Initialized Convex cloud database with Brisbane hire catalog', 'gold');
        })
        .catch((err) => console.warn('Convex seeding note:', err?.message || err));
    }
  }, [convexItems, initialProducts, seedMutation, onToast]);

  // Compute live products: never flash old demo initialProducts while Convex is connecting
  const products = useMemo(() => {
    const baseList = Array.isArray(convexItems) ? convexItems : [];
    const existingIds = new Set(baseList.flatMap(p => [p.id, p._id].filter(Boolean)));
    const pendingAdditions = optimisticAddedItems.filter(p => !existingIds.has(p.id));
    return [...pendingAdditions, ...baseList].filter(
      p => !optimisticDeletedIds.has(p.id) && !optimisticDeletedIds.has(p._id)
    );
  }, [convexItems, optimisticDeletedIds, optimisticAddedItems]);

  const handleAdd = async (newProd) => {
    const cleanProd = sanitizeProductForConvex(newProd);
    setOptimisticAddedItems(prev => [cleanProd, ...prev.filter(p => p.id !== cleanProd.id)]);
    setOptimisticDeletedIds(prev => {
      const next = new Set(prev);
      next.delete(cleanProd.id);
      return next;
    });

    try {
      await addMutation(cleanProd);
      onToast?.(`Added "${cleanProd.name}" to cloud database`, 'gold');
    } catch (e) {
      console.error('Convex products:add error:', e);
      setOptimisticAddedItems(prev => prev.filter(p => p.id !== cleanProd.id));
      onToast?.(`Failed to add "${cleanProd.name}": ${e?.message || 'Cloud error'}`, 'warning');
    }
  };

  const handleUpdate = async (updatedProd) => {
    const cleanProd = sanitizeProductForConvex(updatedProd);
    const targetId = updatedProd.id || updatedProd._id || cleanProd.id;
    try {
      await updateMutation({
        id: String(targetId),
        name: cleanProd.name,
        category: cleanProd.category,
        categoryLabel: cleanProd.categoryLabel,
        priceAUD: cleanProd.priceAUD,
        bondAUD: cleanProd.bondAUD,
        stock: cleanProd.stock,
        sku: cleanProd.sku,
        badge: cleanProd.badge,
        image: cleanProd.image,
        images: cleanProd.images,
        description: cleanProd.description,
        material: cleanProd.material,
        dimensions: cleanProd.dimensions,
        hirePeriod: cleanProd.hirePeriod
      });
      onToast?.(`Updated "${cleanProd.name}" in real-time`, 'gold');
    } catch (e) {
      console.error('Convex products:update error:', e);
      onToast?.(`Failed to update "${cleanProd.name}" in cloud`, 'warning');
    }
  };

  const handleDelete = async (prodId) => {
    if (!prodId) return;
    const matched = products.find(p => p.id === prodId || p._id === prodId);
    const idsToDelete = [prodId, matched?.id, matched?._id].filter(Boolean);

    setOptimisticDeletedIds(prev => new Set([...prev, ...idsToDelete]));
    setOptimisticAddedItems(prev => prev.filter(p => !idsToDelete.includes(p.id)));

    try {
      await removeMutation({ id: String(matched?.id || prodId) });
      if (matched?._id && matched._id !== matched.id) {
        await removeMutation({ id: String(matched._id) }).catch(() => {});
      }
      onToast?.('Removed equipment from cloud database', 'gold');
    } catch (e) {
      console.error('Convex products:remove error:', e);
      setOptimisticDeletedIds(prev => {
        const next = new Set(prev);
        idsToDelete.forEach(id => next.delete(id));
        return next;
      });
      onToast?.('Failed to delete from Convex cloud', 'warning');
    }
  };

  const handleUpdateStock = async (id, newStock) => {
    try {
      await updateStockMutation({ id: String(id), stock: Math.max(0, Number(newStock) || 0) });
      onToast?.('Cloud stock inventory updated', 'gold');
    } catch (e) {
      console.error(e);
    }
  };

  const handleReset = async () => {
    try {
      setOptimisticDeletedIds(new Set());
      setOptimisticAddedItems([]);
      if (typeof resetMutation === 'function') {
        await resetMutation({ defaultProducts: initialProducts });
      } else {
        await seedMutation({ initialProducts });
      }
      try {
        localStorage.setItem('icon_catalog_initialized', 'true');
      } catch {}
      onToast?.('Reset Convex cloud catalog to official defaults', 'gold');
    } catch (e) {
      console.error(e);
      onToast?.('Failed to reset catalog', 'warning');
    }
  };

  return {
    products,
    isRealtime: Array.isArray(convexItems),
    handleAdd,
    handleUpdate,
    handleDelete,
    handleUpdateStock,
    handleReset
  };
}

// 2. Hook used when Convex URL is not configured yet (local state + localStorage)
export function useLocalStore(initialProducts = PRODUCTS, onToast) {
  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem('icon_products_inventory');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return initialProducts;
    } catch {
      return initialProducts;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('icon_products_inventory', JSON.stringify(products));
    } catch (e) {
      console.error(e);
    }
  }, [products]);

  const handleAdd = (newProd) => {
    const cleanProd = sanitizeProductForConvex(newProd);
    setProducts(prev => [cleanProd, ...prev]);
    onToast?.(`Added "${cleanProd.name}" to Brisbane catalog`, 'gold');
  };

  const handleUpdate = (updatedProd) => {
    setProducts(prev =>
      prev.map(p => ((p.id === updatedProd.id || (p._id && p._id === updatedProd._id)) ? { ...p, ...updatedProd } : p))
    );
    onToast?.(`Updated "${updatedProd.name}" successfully`, 'gold');
  };

  const handleDelete = (prodId) => {
    setProducts(prev => prev.filter(p => p.id !== prodId && p._id !== prodId));
    onToast?.('Removed equipment from inventory', 'gold');
  };

  const handleUpdateStock = (id, newStock) => {
    setProducts(prev =>
      prev.map(p => ((p.id === id || p._id === id) ? { ...p, stock: newStock } : p))
    );
    onToast?.('Equipment inventory stock updated', 'gold');
  };

  const handleReset = () => {
    setProducts(initialProducts);
    try {
      localStorage.removeItem('icon_products_inventory');
    } catch {}
    onToast?.('Restored official Brisbane equipment catalog', 'gold');
  };

  return {
    products,
    isRealtime: false,
    handleAdd,
    handleUpdate,
    handleDelete,
    handleUpdateStock,
    handleReset
  };
}
