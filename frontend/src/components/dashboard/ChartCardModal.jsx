import React, { useRef, useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';
import { domToSvg, domToPng } from 'modern-screenshot';

const ChartCardModal = ({ isOpen, onClose, title, children }) => {
    const { nickname, language, t } = useUserSettings();
    const cardRef = useRef(null);
    const [copying, setCopying] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleCopyImage = async () => {
        if (!cardRef.current) return;

        try {
            setCopying(true);

            // Даємо більше часу на рендеринг графіка
            await new Promise(resolve => setTimeout(resolve, 500));

            // Спочатку генеруємо SVG для збереження векторної якості
            const svgDataUrl = await domToSvg(cardRef.current, {
                scale: 3,
                backgroundColor: '#1a1a1a',
                style: {
                    margin: '0',
                    padding: '0'
                }
            });

            // Конвертуємо SVG в високоякісний PNG
            const img = new Image();
            img.src = svgDataUrl;

            await new Promise((resolve) => {
                img.onload = resolve;
            });

            // Створюємо canvas з високою роздільністю
            const canvas = document.createElement('canvas');
            const scale = 6; // Дуже висока роздільність
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;

            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // Масштабуємо і малюємо
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0);

            // Конвертуємо в blob
            const blob = await new Promise(resolve => {
                canvas.toBlob(resolve, 'image/png', 1.0);
            });

            if (!blob) {
                throw new Error(translations.errors.blobFailed[language]);
            }

            try {
                if (navigator.clipboard && navigator.clipboard.write) {
                    await navigator.clipboard.write([
                        new ClipboardItem({
                            'image/png': blob
                        })
                    ]);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                } else {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                }
            } catch (err) {
                console.error('Copy error:', err);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            }
        } catch (error) {
            console.error('Image generation error:', error);
            alert(translations.errors.imageFailed[language]);
        } finally {
            setCopying(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative max-w-6xl w-full mx-4">
                {/* Header with close button */}
                <div className="absolute -top-12 right-0 z-10">
                    <button
                        onClick={onClose}
                        className="text-white hover:text-text-primary transition-colors bg-white/10 hover:bg-white/20 rounded-full p-2 backdrop-blur-sm"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Card for screenshot */}
                <div>
                    <div
                        ref={cardRef}
                        className="bg-gradient-to-br from-surface via-background to-surface border-2 border-text-muted/30 shadow-2xl overflow-hidden relative"
                    >
                        {/* Background decorative elements */}
                        <div className="absolute inset-0 opacity-5">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-primary rounded-full blur-3xl"></div>
                            <div className="absolute bottom-0 left-0 w-96 h-96 bg-text-secondary rounded-full blur-3xl"></div>
                        </div>

                        {/* Grid pattern overlay */}
                        <div
                            className="absolute inset-0 opacity-30"
                            style={{
                                backgroundImage: `
                                    linear-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px),
                                    linear-gradient(90deg, rgba(255, 255, 255, 0.06) 1px, transparent 1px)
                                `,
                                backgroundSize: '20px 20px',
                                maskImage: 'radial-gradient(circle at center, transparent 30%, black 100%)',
                                WebkitMaskImage: 'radial-gradient(circle at center, transparent 30%, black 100%)'
                            }}
                        ></div>

                        {/* Main content */}
                        <div className="relative p-12">
                            {/* Equilibrium branding - top left */}
                            <div className="absolute top-8 left-8">
                                <span className="text-sm font-bold tracking-[0.35em] text-white uppercase">
                                    {nickname ? `Equilibrium x ${nickname}` : 'Equilibrium'}
                                </span>
                            </div>

                            {/* Title - top center */}
                            <div className="mb-8">
                                <h2 className="text-2xl uppercase tracking-[0.4em] font-bold text-text-muted text-center">
                                    {title}
                                </h2>
                                <div className="mt-3 h-px w-32 bg-gradient-to-r from-transparent via-text-muted/40 to-transparent mx-auto"></div>
                            </div>

                            {/* Chart content */}
                            <div className="w-full">
                                {children}
                            </div>

                            {/* Decorative bottom line */}
                            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary/30 to-transparent"></div>
                        </div>
                    </div>
                </div>

                {/* Copy button */}
                <div className="mt-6 flex justify-center">
                    <button
                        onClick={handleCopyImage}
                        disabled={copying}
                        className="flex items-center gap-3 px-6 py-3 bg-primary hover:bg-white text-black font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transform hover:scale-105"
                    >
                        {copied ? (
                            <>
                                <Check size={20} strokeWidth={2.5} />
                                <span>{t(translations.modal.imageCopied)}</span>
                            </>
                        ) : copying ? (
                            <>
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-black"></div>
                                <span>{t(translations.modal.creatingImage)}</span>
                            </>
                        ) : (
                            <>
                                <Copy size={20} strokeWidth={2} />
                                <span>{t(translations.modal.copyChart)}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChartCardModal;
