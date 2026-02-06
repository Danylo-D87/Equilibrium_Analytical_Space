import React, { useState, useEffect, useRef } from 'react';
import { X, Pencil, Trash2, Upload, GripVertical, ArrowLeft, Copy, Check, TrendingUp, TrendingDown } from 'lucide-react';
import { tradeService, portfolioService } from '../../services/api';
import DatePicker from '../ui/DatePicker';
import Select from '../ui/Select';
import { Input } from '../ui/Input';
import PairSelector from '../ui/PairSelector';
import { Button } from '../ui/Button';
import { useDisplayMode } from '../../context/DisplayModeContext';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';
import { domToPng } from 'modern-screenshot';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const SortableImageItem = ({ id, image, index, onRemove, isEditMode }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="relative group bg-surface border border-border rounded-sm overflow-hidden"
        >
            <img
                src={image}
                alt={`Screenshot ${index + 1}`}
                className="w-full min-h-[400px] max-h-[600px] object-contain bg-background"
            />
            {isEditMode && (
                <>
                    <div
                        {...attributes}
                        {...listeners}
                        className="absolute top-2 left-2 p-2 bg-surface/80 rounded-sm cursor-move hover:bg-surface opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                        <GripVertical size={16} className="text-text-secondary" />
                    </div>
                    <button
                        onClick={onRemove}
                        className="absolute top-2 right-2 p-2 bg-destructive-fg text-white rounded-sm hover:bg-red-600 transition-colors opacity-0 group-hover:opacity-100"
                        title="Remove image"
                    >
                        <Trash2 size={16} />
                    </button>
                </>
            )}
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-surface/80 rounded-sm text-xs text-text-secondary">
                #{index + 1}
            </div>
        </div>
    );
};

const TradeViewModal = ({ isOpen, onClose, onSuccess, trade }) => {
    const { displayMode } = useDisplayMode();
    const { nickname, t } = useUserSettings();
    const [isEditMode, setIsEditMode] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [localTrade, setLocalTrade] = useState(trade);
    const textareaRef = useRef(null);
    const cardRef = useRef(null);
    const [copying, setCopying] = useState(false);
    const [copied, setCopied] = useState(false);

    // Get initial_capital from trade's portfolio
    const getInitialBalance = () => {
        if (!localTrade?.portfolio_id || portfolios.length === 0) {
            // If no portfolio selected, sum all portfolios
            return portfolios.reduce((sum, p) => sum + (p.initial_capital || 0), 0) || 10000;
        }
        const portfolio = portfolios.find(p => p.id === localTrade.portfolio_id);
        return portfolio?.initial_capital || 10000;
    };

    const [formData, setFormData] = useState({
        date: '',
        pair: '',
        type: '',
        style: '',
        direction: '',
        risk_amount: '',
        rr_ratio: '',
        status: '',
        notes: '',
        portfolio_id: '',
        entry_price: '',
        exit_price: ''
    });

    const [imageFiles, setImageFiles] = useState([]);
    const [imagePreviews, setImagePreviews] = useState([]);
    const [existingImages, setExistingImages] = useState([]);
    const [imagesToDelete, setImagesToDelete] = useState([]);
    const [imageOrderChanged, setImageOrderChanged] = useState(false);

    const [enums, setEnums] = useState({
        types: [],
        styles: [],
        directions: [],
        statuses: [],
        pairs: []
    });
    const [portfolios, setPortfolios] = useState([]);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragEnd = (event) => {
        const { active, over } = event;

        if (active.id !== over.id) {
            setImagePreviews((items) => {
                const oldIndex = items.findIndex((_, i) => i === active.id);
                const newIndex = items.findIndex((_, i) => i === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });

            // Also reorder existingImages to keep them in sync
            setExistingImages((items) => {
                if (items.length > 0) {
                    const oldIndex = active.id;
                    const newIndex = over.id;
                    return arrayMove(items, oldIndex, newIndex);
                }
                return items;
            });

            // Mark that images were reordered
            setImageOrderChanged(true);
        }
    };

    // Calculate profit based on risk, RR, and status
    const calculateProfit = (riskAmount, rrRatio, status) => {
        const risk = parseFloat(riskAmount) || 0;
        const rr = parseFloat(rrRatio) || 0;

        switch (status) {
            case 'TP':
                return risk * rr;
            case 'SL':
                return -risk;
            case 'BE':
                return 0;
            case 'Active':
                return 0;
            default:
                return 0;
        }
    };

    const fetchEnums = async () => {
        try {
            const [types, styles, directions, statuses, pairs, portfoliosRes] = await Promise.all([
                tradeService.getEnums.types(),
                tradeService.getEnums.styles(),
                tradeService.getEnums.directions(),
                tradeService.getEnums.statuses(),
                tradeService.getPairs(),
                portfolioService.getAll()
            ]);
            setEnums({
                types: types.data,
                styles: styles.data,
                directions: directions.data,
                statuses: statuses.data,
                pairs: pairs.data
            });
            setPortfolios(portfoliosRes.data.filter(p => p.is_active));
        } catch (error) {
            console.error("Failed to fetch enums:", error);
        }
    };

    // Initialize localTrade when trade prop changes
    useEffect(() => {
        if (trade) {
            setLocalTrade(trade);
        }
    }, [trade]);

    useEffect(() => {
        if (isOpen && localTrade) {
            fetchEnums();
            setIsEditMode(false);
            setShowDeleteConfirm(false);
            setImageFiles([]);
            setImagesToDelete([]);

            const formattedDate = localTrade.date ?
                (localTrade.date.includes('T') ? localTrade.date.split('T')[0] : localTrade.date) : '';

            setFormData({
                date: formattedDate,
                pair: localTrade.pair || '',
                type: localTrade.type || localTrade.trade_type || '',
                style: localTrade.style || '',
                direction: localTrade.direction || '',
                risk_amount: localTrade.risk_amount || '',
                rr_ratio: localTrade.target_rr || localTrade.rr_ratio || '',
                status: localTrade.status || '',
                notes: localTrade.notes || '',
                portfolio_id: localTrade.portfolio_id ? localTrade.portfolio_id.toString() : '',
                entry_price: localTrade.entry_price || '',
                exit_price: localTrade.exit_price || ''
            });

            // Handle existing images - only reset if order wasn't manually changed
            if (!imageOrderChanged) {
                if (localTrade.image_filename) {
                    const images = localTrade.image_filename.split(',').filter(Boolean);
                    const imageUrls = images.map(img => `http://127.0.0.1:8000/api/images/${img.trim()}`);
                    setExistingImages(images);
                    setImagePreviews(imageUrls);
                } else {
                    setExistingImages([]);
                    setImagePreviews([]);
                }
            }
        }
    }, [isOpen, localTrade]);

    useEffect(() => {
        if (!isOpen) {
            imagePreviews.forEach(preview => {
                if (preview && preview.startsWith('blob:')) {
                    URL.revokeObjectURL(preview);
                }
            });
        }
    }, [isOpen]);

    // Auto-resize textarea when formData.notes changes
    useEffect(() => {
        if (textareaRef.current && formData.notes) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
        }
    }, [formData.notes]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));

        // Auto-resize textarea
        if (name === 'notes' && textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
        }
    };

    const handleImageSelection = (files) => {
        const filesArray = Array.from(files);
        setImageFiles(prev => [...prev, ...filesArray]);
        const newPreviews = filesArray.map(file => URL.createObjectURL(file));
        setImagePreviews(prev => [...prev, ...newPreviews]);
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleImageSelection(e.target.files);
        }
    };

    const handlePaste = (e) => {
        if (!isEditMode) return;

        const items = e.clipboardData.items;
        const files = [];
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const blob = items[i].getAsFile();
                if (blob) {
                    const file = new File([blob], `pasted-image-${Date.now()}.png`, { type: blob.type });
                    files.push(file);
                }
            }
        }
        if (files.length > 0) {
            handleImageSelection(files);
            e.preventDefault();
        }
    };

    useEffect(() => {
        const handleGlobalPaste = (e) => {
            if (!isOpen || !isEditMode) return;

            const items = e.clipboardData.items;
            const files = [];
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    if (blob) {
                        const file = new File([blob], `pasted-image-${Date.now()}.png`, { type: blob.type });
                        files.push(file);
                    }
                }
            }
            if (files.length > 0) {
                handleImageSelection(files);
                e.preventDefault();
            }
        };

        if (isOpen && isEditMode) {
            document.addEventListener('paste', handleGlobalPaste);
        }
        return () => document.removeEventListener('paste', handleGlobalPaste);
    }, [isOpen, isEditMode]);

    const removeImage = (index) => {
        const preview = imagePreviews[index];

        // Check if it's an existing image or a new one
        if (preview && !preview.startsWith('blob:')) {
            // It's an existing image - mark for deletion
            const existingIndex = existingImages.findIndex(img =>
                preview.includes(img.trim())
            );
            if (existingIndex !== -1) {
                setImagesToDelete(prev => [...prev, existingImages[existingIndex]]);
                setExistingImages(prev => prev.filter((_, i) => i !== existingIndex));
            }
        } else if (preview && preview.startsWith('blob:')) {
            URL.revokeObjectURL(preview);
            // Find the index in imageFiles (offset by existing images count)
            const fileIndex = index - (existingImages.length - imagesToDelete.length);
            if (fileIndex >= 0) {
                setImageFiles(prev => prev.filter((_, i) => i !== fileIndex));
            }
        }

        setImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            const calculatedProfit = calculateProfit(formData.risk_amount, formData.rr_ratio, formData.status);

            const payload = {
                date: formData.date,
                pair: formData.pair.trim(),
                type: formData.type,
                style: formData.style,
                direction: formData.direction,
                status: formData.status,
                risk_amount: parseFloat(formData.risk_amount),
                profit_amount: calculatedProfit,
                rr_ratio: parseFloat(formData.rr_ratio) || 0,
                notes: formData.notes?.trim() || null,
                portfolio_id: formData.portfolio_id ? parseInt(formData.portfolio_id) : null,
                entry_price: formData.entry_price ? parseFloat(formData.entry_price) : null,
                exit_price: formData.exit_price ? parseFloat(formData.exit_price) : null
            };

            await tradeService.update(localTrade.id, payload);

            // Delete images marked for deletion
            for (const imgToDelete of imagesToDelete) {
                await tradeService.deleteImage(localTrade.id, imgToDelete);
            }

            // Upload new images
            for (const imageFile of imageFiles) {
                await tradeService.uploadImage(localTrade.id, imageFile);
            }

            // Update local trade object with new data
            const updatedTrade = { ...localTrade, ...payload };

            // Update images list by removing deleted ones and keeping existing
            if (imagesToDelete.length > 0 || imageFiles.length > 0) {
                // Get fresh trade data to ensure images are up to date
                const freshTrade = await tradeService.getOne(localTrade.id);
                updatedTrade.images = freshTrade.data.images;
                updatedTrade.image_filename = freshTrade.data.image_filename;
            }

            // Update local trade state so view mode shows new data
            setLocalTrade(updatedTrade);
            setIsEditMode(false);
            setImagesToDelete([]);
            setImageFiles([]);
            onSuccess();
        } catch (error) {
            console.error("Failed to save trade:", error);
            alert(`Error: ${error.response?.data?.detail || error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        setLoading(true);
        try {
            await tradeService.delete(localTrade.id);
            onSuccess();
            onClose();
        } catch (error) {
            console.error("Failed to delete trade:", error);
            alert(`Error: ${error.response?.data?.detail || error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleCopyImage = async () => {
        if (!cardRef.current) return;
        try {
            setCopying(true);
            await new Promise(resolve => setTimeout(resolve, 300));

            // Direct high-res PNG capture — no SVG intermediate
            const dataUrl = await domToPng(cardRef.current, {
                scale: 3,
                quality: 1.0,
                backgroundColor: '#111111',
                style: {
                    margin: '0',
                    padding: '0',
                    transform: 'scale(1)',
                    transformOrigin: 'top left'
                }
            });

            const response = await fetch(dataUrl);
            const blob = await response.blob();
            if (!blob) throw new Error('Failed to create blob');

            try {
                if (navigator.clipboard && navigator.clipboard.write) {
                    await navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                } else {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `trade-${localTrade.pair}-${localTrade.date}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                }
            } catch (err) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `trade-${localTrade.pair}-${localTrade.date}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            }
        } catch (error) {
            console.error('Image generation error:', error);
        } finally {
            setCopying(false);
        }
    };

    if (!isOpen || !localTrade) return null;

    const calculatedProfit = calculateProfit(formData.risk_amount, formData.rr_ratio, formData.status);
    const profitColor = calculatedProfit > 0 ? 'text-success-fg' : calculatedProfit < 0 ? 'text-destructive-fg' : 'text-text-secondary';

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-xl p-4">
            <div className="w-full max-w-[94vw] max-h-[94vh] overflow-hidden rounded-sm shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 flex items-center justify-between shrink-0">
                    <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
                        {isEditMode ? 'Edit Trade' : 'Trade Details'}
                    </h2>
                    <div className="flex items-center gap-3 bg-surface/90 backdrop-blur-sm px-2 py-1.5 rounded-sm">
                        {!isEditMode ? (
                            <button
                                onClick={() => setIsEditMode(true)}
                                className="p-2 text-text-secondary hover:text-text-primary hover:bg-surface-highlight rounded-sm transition-colors"
                                title="Edit trade"
                            >
                                <Pencil size={18} />
                            </button>
                        ) : (
                            <button
                                onClick={() => setShowDeleteConfirm(true)}
                                className="p-2 text-destructive-fg hover:text-destructive hover:bg-destructive/20 hover:scale-105 rounded-sm transition-all duration-200"
                                title="Delete trade"
                            >
                                <Trash2 size={18} />
                            </button>
                        )}
                        <button onClick={onClose} className="p-2 text-text-secondary hover:text-text-primary transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left side - Data (40%) */}
                    <div className="w-[45%] flex flex-col overflow-hidden bg-transparent">
                        {isEditMode ? (
                            /* Edit Mode with scrollable content and fixed buttons */
                            <>
                                <div className="flex-1 overflow-y-auto p-6" style={{
                                    scrollbarWidth: 'thin',
                                    scrollbarColor: 'rgba(255, 255, 255, 0.2) transparent'
                                }}>
                                    <div className="flex justify-center">
                                        <div className="w-full max-w-lg">
                                            <div className="space-y-6">
                                                <div className="grid grid-cols-2 gap-5">
                                                    <DatePicker
                                                        label="Date"
                                                        value={formData.date}
                                                        onChange={(date) => setFormData(prev => ({ ...prev, date }))}
                                                    />
                                                    <PairSelector
                                                        label="Pair"
                                                        value={formData.pair}
                                                        onChange={(pair) => setFormData(prev => ({ ...prev, pair }))}
                                                        existingPairs={enums.pairs || []}
                                                        placeholder="BTC/USD"
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-5">
                                                    <Select
                                                        label="Type"
                                                        value={formData.type}
                                                        onChange={(val) => setFormData(prev => ({ ...prev, type: val }))}
                                                        options={enums.types}
                                                        placeholder="Select Type"
                                                    />
                                                    <Select
                                                        label="Style"
                                                        value={formData.style}
                                                        onChange={(val) => setFormData(prev => ({ ...prev, style: val }))}
                                                        options={enums.styles}
                                                        placeholder="Select Style"
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-5">
                                                    <Select
                                                        label="Direction"
                                                        value={formData.direction}
                                                        onChange={(val) => setFormData(prev => ({ ...prev, direction: val }))}
                                                        options={enums.directions}
                                                        placeholder="Select Direction"
                                                    />
                                                    <Select
                                                        label="Status"
                                                        value={formData.status}
                                                        onChange={(val) => setFormData(prev => ({ ...prev, status: val }))}
                                                        options={enums.statuses}
                                                        placeholder="Select Status"
                                                    />
                                                </div>

                                                {/* Portfolio Selector */}
                                                {portfolios.length > 0 && (
                                                    <div className="grid grid-cols-1 gap-5">
                                                        <Select
                                                            label="Portfolio *"
                                                            value={formData.portfolio_id}
                                                            onChange={(val) => setFormData(prev => ({ ...prev, portfolio_id: val }))}
                                                            options={portfolios.map(p => ({ value: p.id.toString(), label: `${p.name} ($${p.initial_capital?.toLocaleString()})` }))}
                                                            placeholder="Select Portfolio (Required)"
                                                        />
                                                    </div>
                                                )}

                                                <div className="grid grid-cols-2 gap-5">
                                                    <Input
                                                        label="Risk ($)"
                                                        type="number"
                                                        step="0.01"
                                                        name="risk_amount"
                                                        placeholder="100"
                                                        value={formData.risk_amount}
                                                        onChange={handleChange}
                                                    />
                                                    <Input
                                                        label="Target RR"
                                                        type="number"
                                                        step="0.01"
                                                        name="rr_ratio"
                                                        placeholder="2.5"
                                                        value={formData.rr_ratio}
                                                        onChange={handleChange}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-5">
                                                    <Input
                                                        label="Entry Price"
                                                        type="number"
                                                        step="0.0001"
                                                        name="entry_price"
                                                        placeholder="Optional"
                                                        value={formData.entry_price}
                                                        onChange={handleChange}
                                                    />
                                                    <Input
                                                        label="Exit Price"
                                                        type="number"
                                                        step="0.0001"
                                                        name="exit_price"
                                                        placeholder="Optional"
                                                        value={formData.exit_price}
                                                        onChange={handleChange}
                                                    />
                                                </div>

                                                {/* Auto-calculated profit display */}
                                                {(formData.risk_amount && formData.rr_ratio && formData.status) && (
                                                    <div className="p-5 bg-surface-hover/60 border border-border/50 rounded-xl backdrop-blur-sm overflow-hidden relative group">
                                                        <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                                        <div className="relative z-10 flex items-end justify-between">
                                                            <div>
                                                                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-1">
                                                                    P&L
                                                                </div>
                                                                <div className={`text-3xl font-light tracking-tight ${profitColor}`}>
                                                                    {calculatedProfit >= 0 ? '+' : ''}{calculatedProfit.toFixed(2)} <span className="text-lg opacity-50">$</span>
                                                                </div>
                                                                {formData.portfolio_id && portfolios.length > 0 && (() => {
                                                                    const selectedPortfolio = portfolios.find(p => p.id === parseInt(formData.portfolio_id));
                                                                    if (selectedPortfolio && selectedPortfolio.initial_capital) {
                                                                        const percentPnL = (calculatedProfit / selectedPortfolio.initial_capital) * 100;
                                                                        return (
                                                                            <div className={`text-sm font-light mt-1 ${profitColor}`}>
                                                                                {percentPnL >= 0 ? '+' : ''}{percentPnL.toFixed(2)}%
                                                                            </div>
                                                                        );
                                                                    }
                                                                    return null;
                                                                })()}
                                                            </div>
                                                            <div className="text-right">
                                                                <div className="text-xs font-medium text-white/60 mb-0.5">
                                                                    {formData.status === 'TP' && 'Take Profit'}
                                                                    {formData.status === 'SL' && 'Stop Loss Hit'}
                                                                    {formData.status === 'BE' && 'Break Even'}
                                                                    {formData.status === 'Active' && 'Active Trade'}
                                                                </div>
                                                                <div className="text-[10px] text-white/30 font-mono">
                                                                    {formData.status === 'TP' && `${formData.risk_amount} × ${formData.rr_ratio}R`}
                                                                    {formData.status === 'SL' && `-${formData.risk_amount} Risk`}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="space-y-2 pt-2">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-[0.15em] text-white/40 pl-1">Notes</label>
                                                    <textarea
                                                        ref={textareaRef}
                                                        name="notes"
                                                        value={formData.notes}
                                                        onChange={handleChange}
                                                        placeholder="Add your trade notes, analysis, or observations..."
                                                        className="w-full bg-surface-hover/60 border border-border/50 rounded-xl p-4 text-sm font-light text-white/80 placeholder:text-white/20 focus:outline-none focus:border-white/10 focus:bg-surface-highlight transition-all resize-none overflow-hidden min-h-[120px] leading-relaxed"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {/* Fixed Footer with buttons in edit mode */}
                                <div className="p-4 border-t border-border/30 shrink-0">
                                    <div className="flex justify-end gap-3">
                                        <button
                                            onClick={() => {
                                                setIsEditMode(false);
                                                // Reset form to original values
                                                const formattedDate = localTrade.date ?
                                                    (localTrade.date.includes('T') ? localTrade.date.split('T')[0] : localTrade.date) : '';
                                                setFormData({
                                                    date: formattedDate,
                                                    pair: localTrade.pair || '',
                                                    type: localTrade.type || localTrade.trade_type || '',
                                                    style: localTrade.style || '',
                                                    direction: localTrade.direction || '',
                                                    risk_amount: localTrade.risk_amount || '',
                                                    rr_ratio: localTrade.target_rr || localTrade.rr_ratio || '',
                                                    status: localTrade.status || '',
                                                    notes: localTrade.notes || '',
                                                    portfolio_id: localTrade.portfolio_id ? localTrade.portfolio_id.toString() : '',
                                                    entry_price: localTrade.entry_price || '',
                                                    exit_price: localTrade.exit_price || ''
                                                });
                                            }}
                                            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-text-muted hover:text-text-primary transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSave}
                                            disabled={loading}
                                            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 rounded-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {loading ? 'Saving...' : 'Save Changes'}
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* View Mode — 100% inline styles for pixel-perfect screenshot */
                            <div className="flex-1 overflow-y-auto p-6 flex flex-col" style={{
                                scrollbarWidth: 'thin',
                                scrollbarColor: 'rgba(255, 255, 255, 0.2) transparent'
                            }}>
                                <div className="w-full max-w-md mx-auto flex-1 flex flex-col">
                                    <div
                                        ref={cardRef}
                                        style={{
                                            background: 'linear-gradient(180deg, #151515 0%, #111111 100%)',
                                            border: '1px solid rgba(255,255,255,0.07)',
                                            overflow: 'hidden',
                                            position: 'relative',
                                            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                        }}
                                    >
                                        {/* Grid — simple CSS, no mask-image, no blur */}
                                        <div style={{
                                            position: 'absolute',
                                            inset: 0,
                                            opacity: 0.07,
                                            backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
                                            backgroundSize: '24px 24px',
                                        }} />

                                        <div style={{ position: 'relative', padding: '32px' }}>
                                            {/* Branding + Direction */}
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px' }}>
                                                <span style={{ fontSize: '9px', fontWeight: 500, letterSpacing: '0.3em', color: 'rgba(255,255,255,0.28)', textTransform: 'uppercase' }}>
                                                    {nickname ? `Equilibrium × ${nickname}` : 'Equilibrium'}
                                                </span>
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', gap: '4px',
                                                    padding: '3px 8px',
                                                    border: `1px solid ${localTrade.direction === 'Long' ? 'rgba(74,222,128,0.2)' : 'rgba(248,113,113,0.2)'}`,
                                                    color: localTrade.direction === 'Long' ? '#4ade80' : '#f87171',
                                                }}>
                                                    {localTrade.direction === 'Long'
                                                        ? <TrendingUp size={11} strokeWidth={1.5} />
                                                        : <TrendingDown size={11} strokeWidth={1.5} />}
                                                    <span style={{ fontSize: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
                                                        {localTrade.direction}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Pair + Date */}
                                            <div style={{ marginBottom: '28px' }}>
                                                <h3 style={{ fontSize: '24px', fontWeight: 600, color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase', letterSpacing: '0.05em', lineHeight: 1.1, margin: 0 }}>
                                                    {localTrade.pair}
                                                </h3>
                                                <div style={{ marginTop: '8px', fontSize: '10px', color: 'rgba(255,255,255,0.22)', fontWeight: 300, letterSpacing: '0.06em' }}>
                                                    {new Date(localTrade.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                                                </div>
                                            </div>

                                            <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)', marginBottom: '28px' }} />

                                            {/* P&L */}
                                            <div style={{ marginBottom: '28px' }}>
                                                <div style={{ fontSize: '8px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.22)', marginBottom: '10px' }}>
                                                    Profit & Loss
                                                </div>
                                                <div style={{
                                                    fontSize: '36px', fontWeight: 300, fontVariantNumeric: 'tabular-nums',
                                                    letterSpacing: '-0.02em', lineHeight: 1.1,
                                                    color: localTrade.profit_amount > 0 ? '#4ade80' : localTrade.profit_amount < 0 ? '#f87171' : 'rgba(255,255,255,0.45)',
                                                }}>
                                                    {displayMode === 'percentage' ? (
                                                        <>{localTrade.profit_amount > 0 ? '+' : ''}{((localTrade.profit_amount / getInitialBalance()) * 100).toFixed(2)}<span style={{ fontSize: '16px', marginLeft: '3px', opacity: 0.4, fontWeight: 400 }}>%</span></>
                                                    ) : (
                                                        <>{localTrade.profit_amount > 0 ? '+' : ''}{Number(localTrade.profit_amount || 0).toFixed(2)}<span style={{ fontSize: '16px', marginLeft: '3px', opacity: 0.4, fontWeight: 400 }}>$</span></>
                                                    )}
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                                                    <span style={{
                                                        padding: '2px 7px', fontSize: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em',
                                                        ...(localTrade.status === 'TP' ? { background: 'rgba(74,222,128,0.08)', color: 'rgba(74,222,128,0.75)', border: '1px solid rgba(74,222,128,0.12)' }
                                                            : localTrade.status === 'SL' ? { background: 'rgba(248,113,113,0.08)', color: 'rgba(248,113,113,0.75)', border: '1px solid rgba(248,113,113,0.12)' }
                                                            : { background: 'rgba(255,255,255,0.03)', color: 'rgba(255,255,255,0.35)', border: '1px solid rgba(255,255,255,0.06)' }),
                                                    }}>
                                                        {localTrade.status}
                                                    </span>
                                                    {localTrade.risk_amount && (
                                                        <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.18)', fontWeight: 300 }}>
                                                            {(localTrade.profit_amount / localTrade.risk_amount).toFixed(2)}R
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Data rows */}
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '6px' }}>
                                                {[
                                                    { label: 'Risk', value: displayMode === 'percentage' ? `${((localTrade.risk_amount / getInitialBalance()) * 100).toFixed(2)}%` : `$${Number(localTrade.risk_amount || 0).toFixed(2)}` },
                                                    { label: 'RR Target', value: String(localTrade.target_rr || localTrade.rr_ratio || '—') },
                                                    ...(localTrade.entry_price ? [{ label: 'Entry', value: Number(localTrade.entry_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 }) }] : []),
                                                    ...(localTrade.exit_price ? [{ label: 'Exit', value: Number(localTrade.exit_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 }) }] : []),
                                                ].map((item, i) => (
                                                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                        <span style={{ fontSize: '8px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.22)' }}>{item.label}</span>
                                                        <span style={{ fontSize: '13px', fontWeight: 300, color: 'rgba(255,255,255,0.65)', fontVariantNumeric: 'tabular-nums' }}>{item.value}</span>
                                                    </div>
                                                ))}

                                                <div style={{ height: '1px', background: 'rgba(255,255,255,0.04)' }} />

                                                {[
                                                    { label: 'Type', value: localTrade.type || localTrade.trade_type },
                                                    { label: 'Style', value: localTrade.style },
                                                ].map((item, i) => (
                                                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                        <span style={{ fontSize: '8px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.22)' }}>{item.label}</span>
                                                        <span style={{ fontSize: '12px', fontWeight: 300, color: 'rgba(255,255,255,0.45)' }}>{item.value}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Notes */}
                                            {localTrade.notes && (
                                                <div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                                                    <div style={{ fontSize: '8px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.18)', marginBottom: '8px' }}>Notes</div>
                                                    <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.32)', whiteSpace: 'pre-wrap', lineHeight: 1.6, wordBreak: 'break-word', fontWeight: 300 }}>
                                                        {localTrade.notes}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Bottom accent */}
                                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '1px', background: 'linear-gradient(90deg, transparent, rgba(229,229,229,0.15), transparent)' }} />
                                        </div>
                                    </div>

                                    {/* Copy button */}
                                    <div className="mt-4 flex justify-center">
                                        <button
                                            onClick={handleCopyImage}
                                            disabled={copying}
                                            className="flex items-center gap-2.5 px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white/70 hover:text-white font-medium text-sm rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border border-white/[0.08] hover:border-white/15"
                                        >
                                            {copied ? (
                                                <>
                                                    <Check size={15} strokeWidth={2} />
                                                    <span>{t(translations.modal.imageCopied)}</span>
                                                </>
                                            ) : copying ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white/50"></div>
                                                    <span>{t(translations.modal.creatingImage)}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy size={15} strokeWidth={1.5} />
                                                    <span>{t(translations.modal.copyCard)}</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right side - Images (60%) */}
                    <div className="w-[55%] flex flex-col">
                        <div
                            className="flex-1 overflow-y-auto p-4"
                            style={{
                                scrollbarWidth: 'thin',
                                scrollbarColor: 'rgba(255, 255, 255, 0.2) transparent'
                            }}
                        >
                            {imagePreviews.length > 0 ? (
                                <DndContext
                                    sensors={sensors}
                                    collisionDetection={closestCenter}
                                    onDragEnd={handleDragEnd}
                                >
                                    <SortableContext
                                        items={imagePreviews.map((_, index) => index)}
                                        strategy={verticalListSortingStrategy}
                                        disabled={!isEditMode}
                                    >
                                        <div className="space-y-3">
                                            {imagePreviews.map((image, index) => (
                                                <SortableImageItem
                                                    key={index}
                                                    id={index}
                                                    image={image}
                                                    index={index}
                                                    onRemove={() => removeImage(index)}
                                                    isEditMode={isEditMode}
                                                />
                                            ))}
                                        </div>
                                    </SortableContext>
                                </DndContext>
                            ) : (
                                <div className="flex-1 flex items-center justify-center text-text-muted">
                                    <div className="text-center">
                                        <div className="text-sm uppercase tracking-wide text-text-muted">No screenshots</div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Add image button (only in edit mode) */}
                        {isEditMode && (
                            <div className="p-4 shrink-0">
                                <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-border rounded-sm cursor-pointer hover:border-primary/50 hover:bg-surface-highlight/50 transition-colors">
                                    <Upload size={16} className="text-text-secondary" />
                                    <span className="text-sm text-text-secondary">Add image (or paste Ctrl+V)</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        )}
                    </div>
                </div>

                {/* Delete Confirmation Modal */}
                {showDeleteConfirm && (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50">
                        <div className="bg-surface border border-border rounded-sm p-6 max-w-sm mx-4 shadow-2xl">
                            <div className="text-center">
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
                                    <Trash2 size={24} className="text-destructive-fg" />
                                </div>
                                <h3 className="text-lg font-bold text-text-primary mb-2">Delete Trade?</h3>
                                <p className="text-sm text-text-muted mb-6">
                                    This action cannot be undone. The trade and all associated data will be permanently removed.
                                </p>
                                <div className="flex gap-3 justify-center">
                                    <Button
                                        variant="ghost"
                                        onClick={() => setShowDeleteConfirm(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        variant="primary"
                                        className="bg-destructive-fg hover:bg-red-600"
                                        onClick={handleDelete}
                                        disabled={loading}
                                    >
                                        {loading ? 'Deleting...' : 'Delete'}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TradeViewModal;
