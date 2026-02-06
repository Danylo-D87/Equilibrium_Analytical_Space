import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Activity, Shield, Target, Zap, AlertTriangle, DollarSign, BarChart2, Scale, Percent, Gauge, Info } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
import { useDisplayMode } from '../../context/DisplayModeContext';
import { useUserSettings } from '../../context/UserSettingsContext';
import { formatDisplayValue, formatNAV } from '../../utils/displayFormatters';
import { translations } from '../../i18n/translations';
import MetricInfoModal from './MetricInfoModal';
import MetricCardModal from './MetricCardModal';
import AlphaCurveChart from './AlphaCurveChart';
import DrawdownChart from './DrawdownChart';
import RollingMetricsChart from './RollingMetricsChart';
import RollingWinRateChart from './RollingWinRateChart';
import RMultipleDistributionChart from './RMultipleDistributionChart';
import RiskAdjustedComparisonChart from './RiskAdjustedComparisonChart';
import DailyReturnsChart from './DailyReturnsChart';
import NAVHistoryChart from './NAVHistoryChart';
import RollingInformationRatioChart from './RollingInformationRatioChart';
import ExpectedVsActualReturnChart from './ExpectedVsActualReturnChart';
import ComparativeDrawdownChart from './ComparativeDrawdownChart';
import NAVvsHighWatermarkChart from './NAVvsHighWatermarkChart';
import RollingTrackingErrorChart from './RollingTrackingErrorChart';

const MetricsGrid = ({ metrics, alphaCurveData, drawdownData, rollingMetricsData, dailyReturnsData, rollingWinRateData, rMultipleData, riskAdjustedData, navHistoryData, rollingInfoRatioData, expectedVsActualData, comparativeDrawdownData, navVsHWMData, rollingTEData, chartsLoading }) => {
    const { displayMode } = useDisplayMode();

    if (!metrics) return null;

    const formatMetricValue = (value, suffix = '') => {
        if (value === null || value === undefined) return 'N/A';
        if (value === 0 && suffix !== '%' && suffix !== 'R') return 'N/A'; // 0 для волатильних метрик = недостатньо даних
        return `${value.toFixed(2)}${suffix}`;
    };

    const metricCards = [
        {
            title: 'TOTAL PROFIT',
            value: formatDisplayValue(metrics.total_profit || 0, displayMode, metrics.initial_balance),
            icon: DollarSign,
            trend: metrics.total_profit >= 0 ? 'positive' : 'negative',
            subtitle: `${metrics.portfolio_return?.toFixed(2) || '0.00'}% Return`,
            hasInfo: true
        },
        {
            title: 'EXCESS RETURN',
            value: metrics.excess_return !== null && metrics.excess_return !== undefined
                ? `${metrics.excess_return.toFixed(2)}%`
                : 'N/A',
            icon: BarChart2,
            trend: metrics.excess_return > 0 ? 'positive' : 'negative',
            subtitle: 'vs Benchmark',
            hasInfo: true
        },
        {
            title: 'CURRENT NAV',
            value: formatNAV(metrics.current_nav || 0, displayMode, metrics.initial_balance),
            icon: TrendingUp,
            subtitle: displayMode === 'currency'
                ? `From $${metrics.initial_balance?.toLocaleString()}`
                : `Initial: 0.00%`,
            hasInfo: true
        },
        {
            title: 'SHARPE RATIO',
            value: (metrics.sharpe_ratio === null || metrics.sharpe_ratio === undefined || metrics.sharpe_ratio === 0)
                ? 'N/A'
                : metrics.sharpe_ratio.toFixed(2),
            icon: Percent,
            trend: metrics.sharpe_ratio > 1 ? 'positive' : 'neutral',
            subtitle: (metrics.sharpe_ratio === null || metrics.sharpe_ratio === undefined || metrics.sharpe_ratio === 0)
                ? 'Insufficient Data'
                : 'Risk/Reward',
            hasInfo: true
        },
        {
            title: 'SORTINO RATIO',
            value: (metrics.sortino_ratio === null || metrics.sortino_ratio === undefined || metrics.sortino_ratio === 0)
                ? 'N/A'
                : metrics.sortino_ratio.toFixed(2),
            icon: Shield,
            trend: metrics.sortino_ratio > 1 ? 'positive' : metrics.sortino_ratio > 0 ? 'neutral' : 'negative',
            subtitle: (metrics.sortino_ratio === null || metrics.sortino_ratio === undefined || metrics.sortino_ratio === 0)
                ? 'Insufficient Data'
                : 'Downside Risk',
            hasInfo: true
        },
        {
            title: 'INFO RATIO',
            value: (metrics.information_ratio === null || metrics.information_ratio === undefined || metrics.information_ratio === 0)
                ? 'N/A'
                : metrics.information_ratio.toFixed(2),
            icon: Zap,
            trend: metrics.information_ratio > 1 ? 'positive' : metrics.information_ratio > 0.5 ? 'neutral' : 'negative',
            subtitle: (metrics.information_ratio === null || metrics.information_ratio === undefined || metrics.information_ratio === 0)
                ? 'Insufficient Data'
                : (metrics.ir_interpretation || 'N/A'),
            hasInfo: true
        },
        {
            title: 'BETA (β)',
            value: (metrics.beta === null || metrics.beta === undefined || metrics.beta === 0)
                ? 'N/A'
                : metrics.beta.toFixed(2),
            icon: Activity,
            trend: Math.abs(metrics.beta) > 1.5 ? 'negative' : 'neutral',
            subtitle: (metrics.beta === null || metrics.beta === undefined || metrics.beta === 0)
                ? 'Insufficient Data'
                : 'Correlation',
            hasInfo: true
        },
        {
            title: 'EXP. RETURN',
            value: (metrics.expected_return === null || metrics.expected_return === undefined)
                ? 'N/A'
                : `${metrics.expected_return.toFixed(2)}%`,
            icon: Target,
            trend: metrics.expected_return > 0 ? 'positive' : 'negative',
            subtitle: 'CAPM Model',
            hasInfo: true
        },
        {
            title: 'WIN RATE',
            value: metrics.win_rate !== null && metrics.win_rate !== undefined
                ? `${metrics.win_rate.toFixed(1)}%`
                : 'N/A',
            icon: Target,
            subtitle: `${metrics.winning_trades || 0}W / ${metrics.losing_trades || 0}L`,
            hasInfo: true
        },
        {
            title: 'MAX DRAWDOWN',
            value: metrics.max_drawdown_portfolio !== null && metrics.max_drawdown_portfolio !== undefined
                ? `${metrics.max_drawdown_portfolio.toFixed(2)}%`
                : 'N/A',
            icon: AlertTriangle,
            trend: 'negative',
            subtitle: `Peak to Trough`,
            hasInfo: true
        },
        {
            title: 'DD OUTPERFORM',
            value: metrics.drawdown_outperformance !== null && metrics.drawdown_outperformance !== undefined
                ? `${metrics.drawdown_outperformance.toFixed(2)}%`
                : 'N/A',
            icon: Scale,
            trend: metrics.drawdown_outperformance > 0 ? 'positive' : 'negative',
            subtitle: metrics.max_drawdown_benchmark !== null
                ? `vs BTC ${metrics.max_drawdown_benchmark.toFixed(2)}%`
                : 'N/A',
            hasInfo: true
        },
        {
            title: 'HIGH WATERMARK',
            value: formatNAV(metrics.high_watermark || 0, displayMode, metrics.initial_balance),
            icon: TrendingUp,
            subtitle: 'Historical Peak',
            hasInfo: true
        },
        {
            title: 'TRACKING ERROR',
            value: (metrics.tracking_error === null || metrics.tracking_error === undefined || metrics.tracking_error === 0)
                ? 'N/A'
                : `${metrics.tracking_error.toFixed(2)}%`,
            icon: Activity,
            subtitle: (metrics.tracking_error === null || metrics.tracking_error === undefined || metrics.tracking_error === 0)
                ? 'Insufficient Data'
                : 'Volatility vs BTC',
            hasInfo: true
        },
        {
            title: 'TOTAL R MULTIPLE',
            value: metrics.total_r !== null && metrics.total_r !== undefined
                ? `${metrics.total_r.toFixed(2)}R`
                : 'N/A',
            icon: Gauge,
            subtitle: metrics.average_r !== null && metrics.average_r !== undefined
                ? `Avg: ${metrics.average_r.toFixed(2)}R`
                : 'N/A',
            hasInfo: true
        }
    ];

    return (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 h-full">
            {metricCards.map((card, idx) => (
                <MetricCard
                    key={idx}
                    {...card}
                    alphaCurveData={alphaCurveData}
                    drawdownData={drawdownData}
                    rollingMetricsData={rollingMetricsData}
                    dailyReturnsData={dailyReturnsData}
                    rollingWinRateData={rollingWinRateData}
                    rMultipleData={rMultipleData}
                    riskAdjustedData={riskAdjustedData}
                    navHistoryData={navHistoryData}
                    rollingInfoRatioData={rollingInfoRatioData}
                    expectedVsActualData={expectedVsActualData}
                    comparativeDrawdownData={comparativeDrawdownData}
                    navVsHWMData={navVsHWMData}
                    rollingTEData={rollingTEData}
                    chartsLoading={chartsLoading}
                />
            ))}
        </div>
    );
};

const MetricCard = ({ title, value, icon: Icon, trend, subtitle, hasInfo, alphaCurveData, drawdownData, rollingMetricsData, dailyReturnsData, rollingWinRateData, rMultipleData, riskAdjustedData, navHistoryData, rollingInfoRatioData, expectedVsActualData, comparativeDrawdownData, navVsHWMData, rollingTEData, chartsLoading }) => {
    const [showInfo, setShowInfo] = useState(false);
    const [showCardModal, setShowCardModal] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { language, t } = useUserSettings();

    const getTrendColor = () => {
        if (!trend) return 'text-text-primary';
        if (trend === 'positive') return 'text-success-fg';
        if (trend === 'negative') return 'text-destructive-fg';
        return 'text-text-secondary';
    };

    const getMetricInfo = () => {
        const metricTranslation = translations.metrics[title];
        if (!metricTranslation) return null;
        const langData = metricTranslation[language] || metricTranslation['en'];
        return langData;
    };

    return (
        <>
            <Card
                className="hover:border-text-secondary bg-surface transition-colors duration-300 min-h-[80px] flex flex-col justify-center relative overflow-hidden cursor-pointer"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onClick={() => setShowCardModal(true)}
            >
                <CardContent className="p-2.5 flex flex-col justify-between h-full space-y-0.5">
                    <div className="flex justify-between items-start">
                        <span className="text-[9px] uppercase tracking-widest font-bold text-text-muted truncate pr-2">{title}</span>
                        <Icon size={11} className="text-text-secondary opacity-50 flex-shrink-0" />
                    </div>

                    <div>
                        <div className={`text-base font-mono tracking-tight font-medium ${getTrendColor()} truncate`}>
                            {value}
                        </div>
                    </div>

                    <div className="flex items-center justify-between overflow-hidden">
                        <span className="text-[8px] text-text-secondary uppercase tracking-wider truncate">{subtitle}</span>
                    </div>

                    {/* Folded Corner */}
                    {hasInfo && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowInfo(true);
                            }}
                            className="absolute bottom-0 right-0 transition-all duration-200 hover:scale-110"
                            style={{
                                width: 0,
                                height: 0,
                                borderStyle: 'solid',
                                borderWidth: '0 0 22px 22px',
                                borderColor: isHovered
                                    ? 'transparent transparent rgb(115 115 115 / 0.5) transparent'
                                    : 'transparent transparent rgb(115 115 115 / 0.3) transparent',
                                cursor: 'pointer'
                            }}
                        />
                    )}
                </CardContent>
            </Card>

            {/* Metric Card Modal for screenshots */}
            <MetricCardModal
                isOpen={showCardModal}
                onClose={() => setShowCardModal(false)}
                title={title}
                value={value}
                subtitle={subtitle}
                icon={Icon}
            />

            {hasInfo && showInfo && (
                <MetricInfoModal
                    isOpen={showInfo}
                    onClose={() => setShowInfo(false)}
                    {...getMetricInfo()}
                >
                    {title === 'EXCESS RETURN' && (
                        <AlphaCurveChart data={alphaCurveData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'MAX DRAWDOWN' && (
                        <DrawdownChart data={drawdownData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'BETA (β)' && (
                        <RollingMetricsChart data={rollingMetricsData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'WIN RATE' && (
                        <RollingWinRateChart data={rollingWinRateData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'TOTAL R MULTIPLE' && (
                        <RMultipleDistributionChart data={rMultipleData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'SHARPE RATIO' && (
                        <RiskAdjustedComparisonChart data={riskAdjustedData} isLoading={chartsLoading} showTitle={false} metricType="Sharpe Ratio" />
                    )}
                    {title === 'SORTINO RATIO' && (
                        <RiskAdjustedComparisonChart data={riskAdjustedData} isLoading={chartsLoading} showTitle={false} metricType="Sortino Ratio" />
                    )}
                    {title === 'TOTAL PROFIT' && (
                        <DailyReturnsChart data={dailyReturnsData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'CURRENT NAV' && (
                        <NAVHistoryChart data={navHistoryData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'INFO RATIO' && (
                        <RollingInformationRatioChart data={rollingInfoRatioData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'EXP. RETURN' && (
                        <ExpectedVsActualReturnChart data={expectedVsActualData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'DD OUTPERFORM' && (
                        <ComparativeDrawdownChart data={comparativeDrawdownData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'HIGH WATERMARK' && (
                        <NAVvsHighWatermarkChart data={navVsHWMData} isLoading={chartsLoading} showTitle={false} />
                    )}
                    {title === 'TRACKING ERROR' && (
                        <RollingTrackingErrorChart data={rollingTEData} isLoading={chartsLoading} showTitle={false} />
                    )}
                </MetricInfoModal>
            )}
        </>
    );
};

export default MetricsGrid;
