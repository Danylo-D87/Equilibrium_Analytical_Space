import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { TrendingUp, Activity, Gauge, Clock } from 'lucide-react';

const AdvancedMetrics = ({ metrics }) => {
    const [activeTab, setActiveTab] = useState('all');

    if (!metrics) return null;

    const tabs = [
        { id: 'all', label: 'All Time' },
        { id: '30d', label: '30 Days' },
        { id: 'risk', label: 'Risk Analysis' }
    ];

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle>Advanced Metrics</CardTitle>
                    <div className="flex gap-2">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-sm transition-colors ${activeTab === tab.id
                                        ? 'bg-text-primary text-background'
                                        : 'bg-surface-highlight text-text-secondary hover:text-text-primary'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {activeTab === 'all' && <AllTimeMetrics metrics={metrics} />}
                {activeTab === '30d' && <RollingMetrics metrics={metrics} />}
                {activeTab === 'risk' && <RiskMetrics metrics={metrics} />}
            </CardContent>
        </Card>
    );
};

const AllTimeMetrics = ({ metrics }) => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricRow
            icon={TrendingUp}
            label="High Watermark"
            value={`$${metrics.high_watermark?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}`}
            description="Historical peak NAV"
        />
        <MetricRow
            icon={Activity}
            label="Tracking Error"
            value={`${metrics.tracking_error?.toFixed(2)}%`}
            description="Volatility vs BTC"
        />
        <MetricRow
            icon={Gauge}
            label="Total R Multiple"
            value={`${metrics.total_r?.toFixed(2)}R`}
            description={`Avg: ${metrics.average_r?.toFixed(2)}R per trade`}
        />
    </div>
);

const RollingMetrics = ({ metrics }) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MetricRow
            icon={Activity}
            label="30D Correlation to BTC"
            value={metrics.correlation_30d?.toFixed(4) || '0.0000'}
            description={getCorrelationInterpretation(metrics.correlation_30d)}
            valueColor={getCorrelationColor(metrics.correlation_30d)}
        />
        <MetricRow
            icon={TrendingUp}
            label="30D Excess Return (Ann.)"
            value={`${metrics.excess_return_30d_annualized?.toFixed(2)}%`}
            description="Annualized vs BTC"
            valueColor={metrics.excess_return_30d_annualized > 0 ? 'text-success-fg' : 'text-destructive-fg'}
        />
        <MetricRow
            icon={Gauge}
            label="30D Sharpe Ratio"
            value={metrics.sharpe_30d?.toFixed(2) || '0.00'}
            description="Short-term risk/reward"
        />
        <MetricRow
            icon={Clock}
            label="30D Sortino Ratio"
            value={metrics.sortino_30d?.toFixed(2) || '0.00'}
            description="Short-term downside risk"
        />
    </div>
);

const RiskMetrics = ({ metrics }) => (
    <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
            <h4 className="text-xs font-bold uppercase tracking-widest text-text-muted mb-3">Risk Analysis</h4>
            <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                    <span className="text-text-secondary">Max Drawdown:</span>
                    <span className="text-destructive-fg font-mono">{metrics.max_drawdown_portfolio?.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-text-secondary">Benchmark DD:</span>
                    <span className="text-text-secondary font-mono">{metrics.max_drawdown_benchmark?.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border">
                    <span className="text-text-primary font-medium">Outperformance:</span>
                    <span className={`font-mono font-medium ${metrics.drawdown_outperformance > 0 ? 'text-success-fg' : 'text-destructive-fg'}`}>
                        {metrics.drawdown_outperformance?.toFixed(2)}%
                    </span>
                </div>
            </div>
        </div>
    </div>
);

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

// Helper functions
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

export default AdvancedMetrics;
