import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Activity, TrendingUp, Gauge, Clock, Info } from 'lucide-react';
import MetricInfoModal from './MetricInfoModal';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

const RollingMetrics = ({ metrics }) => {
    const [showInfo, setShowInfo] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { language } = useUserSettings();

    if (!metrics) return null;

    const getCorrelationInterpretation = (corr) => {
        if (!corr) return 'No data';
        if (Math.abs(corr) > 0.8) return 'Strong correlation';
        if (Math.abs(corr) > 0.5) return 'Moderate correlation';
        if (Math.abs(corr) > 0.2) return 'Weak correlation';
        return 'No correlation';
    };

    const getCorrelationColor = (corr) => {
        if (!corr) return 'text-text-secondary';
        if (Math.abs(corr) < 0.3) return 'text-success-fg';
        if (Math.abs(corr) < 0.7) return 'text-text-primary';
        return 'text-text-secondary';
    };

    const blockInfo = translations.blocks.rollingMetrics[language] || translations.blocks.rollingMetrics.en;

    return (
        <>
            <Card
                className="h-full relative"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <CardHeader>
                    <CardTitle>Short-Term Rolling Metrics</CardTitle>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowInfo(true);
                        }}
                        className={`absolute top-4 right-4 transition-all duration-200 rounded-full p-1.5 ${isHovered
                            ? 'opacity-100 bg-text-primary/15 text-text-primary hover:bg-text-primary/25 scale-110'
                            : 'opacity-30 bg-text-muted/5'
                            }`}
                    >
                        <Info size={18} className="drop-shadow-lg" strokeWidth={2.5} />
                    </button>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <MetricRow
                            icon={Activity}
                            label="Correlation"
                            value={metrics.correlation_30d?.toFixed(4) || '0.0000'}
                            description={getCorrelationInterpretation(metrics.correlation_30d)}
                            valueColor={getCorrelationColor(metrics.correlation_30d)}
                        />
                        <MetricRow
                            icon={TrendingUp}
                            label="Excess Return"
                            value={`${metrics.excess_return_30d_annualized?.toFixed(2) || '0.00'}%`}
                            description="Annualized vs BTC"
                            valueColor={metrics.excess_return_30d_annualized > 0 ? 'text-success-fg' : 'text-destructive-fg'}
                        />
                        <MetricRow
                            icon={Gauge}
                            label="Sharpe Ratio"
                            value={metrics.sharpe_30d?.toFixed(2) || '0.00'}
                            description="Risk-adjusted return"
                        />
                        <MetricRow
                            icon={Clock}
                            label="Sortino Ratio"
                            value={metrics.sortino_30d?.toFixed(2) || '0.00'}
                            description="Downside risk focus"
                        />
                    </div>
                </CardContent>
            </Card>

            <MetricInfoModal
                isOpen={showInfo}
                onClose={() => setShowInfo(false)}
                {...blockInfo}
            />
        </>
    );
};

const MetricRow = ({ icon: Icon, label, value, description, valueColor = 'text-text-primary' }) => (
    <div className="flex items-start gap-4 p-4 bg-surface-highlight rounded-sm border border-border hover:border-text-secondary transition-colors">
        <div className="p-2 bg-surface rounded-sm">
            <Icon size={18} className="text-text-secondary" />
        </div>
        <div className="flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">{label}</div>
            <div className={`text-lg font-mono font-medium ${valueColor} mb-1`}>{value}</div>
            <div className="text-xs text-text-secondary">{description}</div>
        </div>
    </div>
);

export default RollingMetrics;
