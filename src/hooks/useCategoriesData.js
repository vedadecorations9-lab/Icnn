import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { CATEGORIES } from '../data/products';

const DEFAULT_FALLBACK_IMAGE = '/assets/images/items/Icon 6x3 m Gazebo Hire-2-1024x1024.webp';

function sanitizeCategoryForConvex(cat) {
  const label = String(cat.label || 'Event Category').trim();
  const slug = String(cat.id || label.toLowerCase().replace(/[^a-z0-9]+/g, '-')).trim();
  return {
    id: slug,
    label,
    shortLabel: String(cat.shortLabel || label).trim(),
    tag: String(cat.tag || 'Event Essential').trim(),
    startingPrice: Number(cat.startingPrice) || 50,
    itemCount: typeof cat.itemCount === 'number' ? cat.itemCount : 0,
    pills: Array.isArray(cat.pills)
      ? cat.pills.map(String)
      : ['Commercial Grade', 'Brisbane Fleet'],
    image: String(cat.image || DEFAULT_FALLBACK_IMAGE),
    description: String(cat.description || 'Commercial party hire equipment range.')
  };
}

// 1. Hook used when Convex Cloud URL is connected via Vercel
export function useConvexCategoriesStore(initialCategories = CATEGORIES, onToast) {
  const convexItems = useQuery(api.categories?.list || 'categories:list');
  const addMutation = useMutation(api.categories?.add || 'categories:add');
  const updateMutation = useMutation(api.categories?.update || 'categories:update');
  const removeMutation = useMutation(api.categories?.remove || 'categories:remove');
  const seedMutation = useMutation(api.categories?.seedDefault || 'categories:seedDefault');
  const resetMutation = useMutation(api.categories?.resetToDefaults || 'categories:resetToDefaults');

  const hasSeededRef = useRef(false);
  const [optimisticDeletedCatIds, setOptimisticDeletedCatIds] = useState(() => new Set());
  const [optimisticAddedCats, setOptimisticAddedCats] = useState([]);

  // Auto-seed default categories into Convex on first launch ONLY
  useEffect(() => {
    if (!convexItems || !Array.isArray(convexItems)) return;

    if (convexItems.length > 0) {
      try {
        localStorage.setItem('icon_categories_initialized', 'true');
      } catch {}
      return;
    }

    let isInitialized = false;
    try {
      isInitialized = localStorage.getItem('icon_categories_initialized') === 'true';
    } catch {}

    if (!isInitialized && !hasSeededRef.current && typeof seedMutation === 'function') {
      hasSeededRef.current = true;
      try {
        localStorage.setItem('icon_categories_initialized', 'true');
      } catch {}
      seedMutation({ initialCategories })
        .then(() => {
          onToast?.('Initialized Convex cloud database with Brisbane hire categories', 'gold');
        })
        .catch((err) => console.warn('Convex categories seeding note:', err?.message || err));
    }
  }, [convexItems, initialCategories, seedMutation, onToast]);

  const categories = useMemo(() => {
    const baseList = Array.isArray(convexItems) ? convexItems : initialCategories;
    const existingIds = new Set(baseList.flatMap(c => [c.id, c._id].filter(Boolean)));
    const pendingAdditions = optimisticAddedCats.filter(c => !existingIds.has(c.id));
    return [...baseList, ...pendingAdditions].filter(
      c => !optimisticDeletedCatIds.has(c.id) && !optimisticDeletedCatIds.has(c._id)
    );
  }, [convexItems, initialCategories, optimisticDeletedCatIds, optimisticAddedCats]);

  const handleAddCategory = async (newCat) => {
    const cleanCat = sanitizeCategoryForConvex(newCat);
    setOptimisticAddedCats(prev => [...prev.filter(c => c.id !== cleanCat.id), cleanCat]);
    setOptimisticDeletedCatIds(prev => {
      const next = new Set(prev);
      next.delete(cleanCat.id);
      return next;
    });

    try {
      await addMutation(cleanCat);
      onToast?.(`Added "${cleanCat.label}" category to cloud database`, 'gold');
    } catch (e) {
      console.error('Convex categories:add error:', e);
      setOptimisticAddedCats(prev => prev.filter(c => c.id !== cleanCat.id));
      onToast?.(`Failed to add category "${cleanCat.label}"`, 'warning');
    }
  };

  const handleUpdateCategory = async (updatedCat) => {
    const cleanCat = sanitizeCategoryForConvex(updatedCat);
    const targetId = updatedCat.id || updatedCat._id || cleanCat.id;
    try {
      await updateMutation({
        id: String(targetId),
        label: cleanCat.label,
        shortLabel: cleanCat.shortLabel,
        tag: cleanCat.tag,
        startingPrice: cleanCat.startingPrice,
        itemCount: cleanCat.itemCount,
        pills: cleanCat.pills,
        image: cleanCat.image,
        description: cleanCat.description
      });
      onToast?.(`Updated "${cleanCat.label}" category card`, 'gold');
    } catch (e) {
      console.error('Convex categories:update error:', e);
      onToast?.(`Failed to update category "${cleanCat.label}"`, 'warning');
    }
  };

  const handleDeleteCategory = async (catId) => {
    if (!catId) return;
    const matched = categories.find(c => c.id === catId || c._id === catId);
    const idsToDelete = [catId, matched?.id, matched?._id].filter(Boolean);

    setOptimisticDeletedCatIds(prev => new Set([...prev, ...idsToDelete]));
    setOptimisticAddedCats(prev => prev.filter(c => !idsToDelete.includes(c.id)));

    try {
      await removeMutation({ id: String(matched?.id || catId) });
      if (matched?._id && matched._id !== matched.id) {
        await removeMutation({ id: String(matched._id) }).catch(() => {});
      }
      onToast?.('Removed category card from cloud database', 'gold');
    } catch (e) {
      console.error('Convex categories:remove error:', e);
      setOptimisticDeletedCatIds(prev => {
        const next = new Set(prev);
        idsToDelete.forEach(id => next.delete(id));
        return next;
      });
      onToast?.('Failed to delete category from Convex cloud', 'warning');
    }
  };

  const handleResetCategories = async () => {
    try {
      setOptimisticDeletedCatIds(new Set());
      setOptimisticAddedCats([]);
      if (typeof resetMutation === 'function') {
        await resetMutation({ defaultCategories: initialCategories });
      } else {
        await seedMutation({ initialCategories });
      }
      try {
        localStorage.setItem('icon_categories_initialized', 'true');
      } catch {}
      onToast?.('Reset categories to default Brisbane catalog', 'gold');
    } catch (e) {
      console.error(e);
      onToast?.('Failed to reset categories', 'warning');
    }
  };

  return {
    categories,
    isRealtime: Array.isArray(convexItems),
    handleAddCategory,
    handleUpdateCategory,
    handleDeleteCategory,
    handleResetCategories
  };
}

// 2. Hook used when Convex URL is not configured yet (local state + localStorage)
export function useLocalCategoriesStore(initialCategories = CATEGORIES, onToast) {
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('icon_categories_inventory');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return initialCategories;
    } catch {
      return initialCategories;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('icon_categories_inventory', JSON.stringify(categories));
    } catch (e) {
      console.error(e);
    }
  }, [categories]);

  const handleAddCategory = (newCat) => {
    const cleanCat = sanitizeCategoryForConvex(newCat);
    setCategories(prev => [...prev, cleanCat]);
    onToast?.(`Added "${cleanCat.label}" category card`, 'gold');
  };

  const handleUpdateCategory = (updatedCat) => {
    setCategories(prev =>
      prev.map(c => ((c.id === updatedCat.id || (c._id && c._id === updatedCat._id)) ? { ...c, ...updatedCat } : c))
    );
    onToast?.(`Updated "${updatedCat.label}" category card`, 'gold');
  };

  const handleDeleteCategory = (catId) => {
    setCategories(prev => prev.filter(c => c.id !== catId && c._id !== catId));
    onToast?.('Removed category card from catalog', 'gold');
  };

  const handleResetCategories = () => {
    setCategories(initialCategories);
    try {
      localStorage.removeItem('icon_categories_inventory');
    } catch {}
    onToast?.('Restored official Brisbane categories', 'gold');
  };

  return {
    categories,
    isRealtime: false,
    handleAddCategory,
    handleUpdateCategory,
    handleDeleteCategory,
    handleResetCategories
  };
}
