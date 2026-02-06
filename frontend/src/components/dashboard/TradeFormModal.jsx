import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Trash2, GripVertical } from 'lucide-react';
import { tradeService, portfolioService } from '../../services/api';
import DatePicker from '../ui/DatePicker';
import Select from '../ui/Select';
import { Input } from '../ui/Input';
import PairSelector from '../ui/PairSelector';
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

// Sortable image component
const SortableImageItem = ({ id, image, index, onRemove, isEditMode = true }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="relative group bg-[#0a0a0a] border border-white/5 rounded-xl overflow-hidden shadow-lg shadow-black/20"
        >
            <img
                src={image}
                alt={`Screenshot ${index + 1}`}
                className="w-full min-h-[400px] max-h-[600px] object-contain bg-black/40"
            />
            {isEditMode && (
                <>
                    <div
                        {...attributes}
                        {...listeners}
                        className="absolute top-3 left-3 p-2 bg-black/60 backdrop-blur-md rounded-lg cursor-move hover:bg-black/80 opacity-0 group-hover:opacity-100 transition-all duration-200 border border-white/10"
                    >
                        <GripVertical size={16} className="text-white/70" />
                    </div>
                    <button
                        type="button"
                        onClick={() => onRemove(index)}
                        className="absolute top-3 right-3 p-2 bg-red-500/10 text-red-400 backdrop-blur-md border border-red-500/20 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-red-500 hover:text-white"
                        title="Remove image"
                    >
                        <Trash2 size={16} />
                    </button>
                </>
            )}
        </div>
    );
};

const TradeFormModal = ({ isOpen, onClose, onSuccess }) => {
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
    const [loading, setLoading] = useState(false);
    const [enums, setEnums] = useState({
        types: [],
        styles: [],
        directions: [],
        statuses: [],
        pairs: []
    });
    const [portfolios, setPortfolios] = useState([]);
    const textareaRef = useRef(null);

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

            // Also reorder imageFiles to keep them in sync
            setImageFiles((items) => {
                const oldIndex = active.id;
                const newIndex = over.id;
                return arrayMove(items, oldIndex, newIndex);
            });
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

    useEffect(() => {
        if (isOpen) {
            fetchEnums();
            // Reset form with today's date
            setFormData({
                date: new Date().toISOString().split('T')[0],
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
            setImagePreviews([]);
            setImageFiles([]);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) {
            // Cleanup preview URLs when modal closes
            imagePreviews.forEach(preview => {
                if (preview && preview.startsWith('blob:')) {
                    URL.revokeObjectURL(preview);
                }
            });
            setImagePreviews([]);
        }
    }, [isOpen]);

    // Auto-resize textarea when notes content changes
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

        // Create preview URLs
        const newPreviews = filesArray.map(file => URL.createObjectURL(file));
        setImagePreviews(prev => [...prev, ...newPreviews]);
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleImageSelection(e.target.files);
        }
    };

    const removeImage = (index) => {
        // Revoke blob URL
        if (imagePreviews[index] && imagePreviews[index].startsWith('blob:')) {
            URL.revokeObjectURL(imagePreviews[index]);
        }

        setImageFiles(prev => prev.filter((_, i) => i !== index));
        setImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    const handlePaste = (e) => {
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

    const handleGlobalPaste = (e) => {
        if (!isOpen) return;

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
        if (isOpen) {
            document.addEventListener('paste', handleGlobalPaste);
            fetchEnums();
        }

        return () => {
            document.removeEventListener('paste', handleGlobalPaste);
        };
    }, [isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // Validate required fields
            if (!formData.date || !formData.pair || !formData.type || !formData.style ||
                !formData.direction || !formData.status || !formData.risk_amount || !formData.rr_ratio ||
                !formData.portfolio_id) {
                alert('Please fill in all required fields (including Portfolio)');
                setLoading(false);
                return;
            }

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

            const response = await tradeService.create(payload);
            const tradeId = response.data.id;

            // Upload all images
            for (const imageFile of imageFiles) {
                await tradeService.uploadImage(tradeId, imageFile);
            }

            onSuccess();
            onClose();
        } catch (error) {
            console.error("Failed to save trade:", error);
            if (error.response) {
                alert(`Error: ${JSON.stringify(error.response.data)}`);
            } else if (error.request) {
                alert('Network Error: Unable to connect to server. Please check if backend is running.');
            } else {
                alert(`Error: ${error.message}`);
            }
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const calculatedProfit = calculateProfit(formData.risk_amount, formData.rr_ratio, formData.status);
    const profitColor = calculatedProfit > 0 ? 'text-success-fg' : calculatedProfit < 0 ? 'text-destructive-fg' : 'text-text-secondary';

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-3xl bg-black/40 p-4 transition-all duration-300">
            <div className="w-full max-w-[95vw] h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-300">
                {/* Header */}
                <div className="px-8 py-4 flex items-center justify-end shrink-0">
                    <button
                        onClick={onClose}
                        className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-all duration-300 backdrop-blur-md"
                    >
                        <X size={20} strokeWidth={1.5} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left side - Form */}
                    <div className="w-[45%] bg-[#0a0a0a] flex flex-col overflow-hidden border-r border-white/5 relative">
                        <div className="flex-1 overflow-y-auto px-8 py-8 space-y-8" style={{
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'rgba(255, 255, 255, 0.1) transparent'
                        }}>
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
                                <div className="grid grid-cols-1 gap-5">
                                    <Select
                                        label="Portfolio *"
                                        value={formData.portfolio_id}
                                        onChange={(val) => setFormData(prev => ({ ...prev, portfolio_id: val }))}
                                        options={portfolios.map(p => ({ value: p.id.toString(), label: `${p.name} ($${p.initial_capital?.toLocaleString()})` }))}
                                        placeholder="Select Portfolio (Required)"
                                    />
                                </div>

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
                                    <div className="p-5 bg-gradient-to-br from-white/5 to-transparent rounded-xl border border-white/5 backdrop-blur-sm overflow-hidden relative group">
                                        <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                        <div className="relative z-10 flex items-end justify-between">
                                            <div>
                                                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 mb-1">
                                                    Projected P&L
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
                                                    {formData.status === 'TP' && 'Take Profit Hit'}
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
                                        className="w-full bg-white/[0.02] border border-white/5 rounded-xl p-4 text-sm font-light text-white/80 placeholder:text-white/20 focus:outline-none focus:border-white/10 focus:bg-white/[0.04] transition-all resize-none overflow-hidden min-h-[120px] leading-relaxed"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer - Fixed at bottom */}
                        <div className="shrink-0 p-6 bg-[#0a0a0a] border-t border-white/5">
                            <div className="flex justify-end items-center">
                                <div className="flex gap-4">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-6 py-2.5 text-xs font-medium uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        onClick={handleSubmit}
                                        disabled={loading}
                                        className="px-8 py-2.5 text-xs font-semibold uppercase tracking-widest bg-white text-black hover:bg-gray-200 rounded-md transition-all shadow-lg shadow-white/5 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98]"
                                    >
                                        {loading ? 'Saving...' : 'Log Trade'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right side - Images */}
                    <div className="w-[55%] flex flex-col overflow-hidden relative">

                        <div className="flex-1 overflow-y-auto p-8 relative z-10" style={{
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'rgba(255, 255, 255, 0.1) transparent'
                        }}>
                            {imagePreviews.length > 0 ? (
                                <DndContext
                                    sensors={sensors}
                                    collisionDetection={closestCenter}
                                    onDragEnd={handleDragEnd}
                                >
                                    <SortableContext
                                        items={imagePreviews.map((_, i) => i)}
                                        strategy={verticalListSortingStrategy}
                                    >
                                        <div className="space-y-6">
                                            {imagePreviews.map((preview, index) => (
                                                <SortableImageItem
                                                    key={index}
                                                    id={index}
                                                    image={preview}
                                                    index={index}
                                                    onRemove={removeImage}
                                                />
                                            ))}
                                        </div>
                                    </SortableContext>
                                </DndContext>
                            ) : (
                                <div className="h-full flex items-center justify-center">
                                    <div className="text-center p-12 border border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
                                        <div className="text-white/20 mb-6">
                                            <Upload size={64} className="mx-auto mb-4 opacity-50 stroke-1" />
                                            <div className="text-base font-light tracking-wide">Analysis Charts</div>
                                            <div className="text-xs mt-2 uppercase tracking-widest opacity-60">Drag & Drop or Paste</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Add image area */}
                        <div className="shrink-0 p-8 bg-transparent relative z-10">
                            <label className="group flex items-center justify-center gap-3 p-5 border border-dashed border-white/10 rounded-xl cursor-pointer hover:border-white/20 hover:bg-white/[0.02] transition-all duration-300">
                                <Upload size={18} className="text-white/40 group-hover:text-white/80 transition-colors" />
                                <span className="text-xs font-medium uppercase tracking-widest text-white/40 group-hover:text-white/80 transition-colors">
                                    Upload Images
                                </span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                            </label>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TradeFormModal;
