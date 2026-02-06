import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Activity, TrendingUp, Info } from 'lucide-react';
import MetricInfoModal from './MetricInfoModal';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

const RiskAnalysis = ({ metrics }) => {
    const [showInfo, setShowInfo] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { language } = useUserSettings();

    if (!metrics) return null;

    const getBetaInterpretation = (beta) => {
        if (!beta) return 'No data';
        if (Math.abs(beta) < 0.5) return 'Low market sensitivity';
        if (Math.abs(beta) < 1.0) return 'Below market volatility';
        if (Math.abs(beta) < 1.5) return 'Above market volatility';
        return 'High risk profile';
    };

    const getBetaColor = (beta) => {
        if (!beta) return 'text-text-secondary';
        if (Math.abs(beta) < 1.0) return 'text-success-fg';
        if (Math.abs(beta) < 1.5) return 'text-text-primary';
        return 'text-destructive-fg';
    };

    const getRiskLevelColor = (level) => {
        if (level === 'Low Risk') return 'text-success-fg';
        if (level === 'Medium Risk') return 'text-text-primary';
        if (level === 'High Risk') return 'text-destructive-fg';
        return 'text-text-secondary';
    };

    const blockInfo = translations.blocks.riskAnalysis[language] || translations.blocks.riskAnalysis.en;

    return (
        <>
            <Card
                className="h-full relative overflow-hidden"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <CardHeader>
                    <CardTitle>Risk Analysis</CardTitle>
                    {/* Folded Corner */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowInfo(true);
                        }}
                        className="absolute top-0 right-0 transition-all duration-200 hover:scale-110"
                        style={{
                            width: 0,
                            height: 0,
                            borderStyle: 'solid',
                            borderWidth: '0 22px 22px 0',
                            borderColor: isHovered
                                ? 'transparent rgb(115 115 115 / 0.5) transparent transparent'
                                : 'transparent rgb(115 115 115 / 0.3) transparent transparent',
                            cursor: 'pointer'
                        }}
                    />
                </CardHeader>
                <CardContent>
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <MetricRow
                                icon={Activity}
                                label="Portfolio Beta"
                                value={metrics.beta?.toFixed(4) || '0.0000'}
                                description={getBetaInterpretation(metrics.beta)}
                                valueColor={getBetaColor(metrics.beta)}
                            />
                            <MetricRow
                                icon={TrendingUp}
                                label="Risk Level"
                                value={metrics.risk_level || 'N/A'}
                                description="Overall portfolio risk assessment"
                                valueColor={getRiskLevelColor(metrics.risk_level)}
                            />
                        </div>
                        <div className="p-4 bg-surface-highlight rounded-sm border border-border">
                            <div className="space-y-4 text-sm">
                                <div className="flex justify-between items-center">
                                    <span className="text-text-secondary uppercase text-xs tracking-wider">Max Drawdown</span>
                                    <span className="text-destructive-fg font-mono text-base">{metrics.max_drawdown_portfolio?.toFixed(2)}%</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-text-secondary uppercase text-xs tracking-wider">Benchmark DD</span>
                                    <span className="text-text-secondary font-mono text-base">{metrics.max_drawdown_benchmark?.toFixed(2)}%</span>
                                </div>
                                <div className="flex justify-between items-center pt-3 border-t border-border">
                                    <span className="text-text-primary font-bold uppercase text-xs tracking-wider">Outperformance</span>
                                    <span className={`font-mono font-bold text-lg ${metrics.drawdown_outperformance > 0 ? 'text-success-fg' : 'text-destructive-fg'}`}>
                                        {metrics.drawdown_outperformance?.toFixed(2)}%
                                    </span>
                                </div>
                            </div>
                        </div>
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

export default RiskAnalysis;
