import React from 'react';
import { X } from 'lucide-react';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

const MetricInfoModal = ({ isOpen, onClose, title, description, formula, interpretation, children }) => {
    const { t } = useUserSettings();
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-surface border border-text-muted/20 rounded-lg shadow-2xl max-w-4xl w-full mx-4 overflow-hidden max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="bg-background/50 border-b border-text-muted/20 px-6 py-4 flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-text-primary">{title}</h3>
                    <button
                        onClick={onClose}
                        className="text-text-secondary hover:text-text-primary transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="px-6 py-5 space-y-6">
                    {/* Chart (if provided) - First */}
                    {children && (
                        <div className="bg-background/30 border border-text-muted/10 rounded-lg p-6">
                            <div className="w-full">
                                {children}
                            </div>
                        </div>
                    )}

                    {/* Description */}
                    <div className="bg-surface/50 border border-text-muted/10 rounded-lg p-4">
                        <h4 className="text-sm font-bold text-text-primary uppercase tracking-wider mb-3 border-b border-text-muted/20 pb-2">
                            {t(translations.metricInfo.descriptionHeader)}
                        </h4>
                        <p className="text-sm text-text-secondary leading-relaxed">
                            {description}
                        </p>
                    </div>

                    {/* Interpretation */}
                    <div className="bg-surface/50 border border-text-muted/10 rounded-lg p-4">
                        <h4 className="text-sm font-bold text-text-primary uppercase tracking-wider mb-3 border-b border-text-muted/20 pb-2">
                            {t(translations.metricInfo.interpretationHeader)}
                        </h4>
                        <div className="text-sm text-text-secondary space-y-2.5">
                            {interpretation.map((item, idx) => {
                                // Якщо рядок є заголовком секції (без ":" або містить лише великі літери)
                                const isHeader = item.endsWith(':') || (item === item.toUpperCase() && item.length > 5);

                                if (isHeader) {
                                    return (
                                        <div key={idx} className="font-semibold text-text-primary mt-3 first:mt-0">
                                            {item}
                                        </div>
                                    );
                                }

                                return (
                                    <div key={idx} className="flex items-start gap-2 ml-0">
                                        <span className="text-text-muted mt-0.5 flex-shrink-0">•</span>
                                        <span className="flex-1">{item}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Formula */}
                    <div className="bg-surface/50 border border-text-muted/10 rounded-lg p-4">
                        <h4 className="text-sm font-bold text-text-primary uppercase tracking-wider mb-3 border-b border-text-muted/20 pb-2">
                            {t(translations.metricInfo.formulaHeader)}
                        </h4>
                        <div className="bg-background/70 border border-text-muted/20 rounded-lg p-4">
                            <code className="text-sm text-text-primary font-mono">
                                {formula}
                            </code>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MetricInfoModal;
