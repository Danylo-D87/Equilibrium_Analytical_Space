import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, Cell, LabelList } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function RiskAdjustedComparisonChart({ data, isLoading, showTitle = true, metricType = 'Sharpe Ratio' }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Risk-Adjusted Metrics</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Risk-Adjusted Metrics</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    No data available
                </div>
            </Card>
        );
    }

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-surface border border-text-muted/20 rounded-lg shadow-2xl px-3 py-2">
                    <p className="text-xs text-text-secondary mb-1">{payload[0].payload.metric_name}</p>
                    {payload.map((entry, index) => (
                        <p key={index} className="text-sm font-semibold" style={{ color: entry.fill }}>
                            {entry.name}: {entry.value.toFixed(2)}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    // Фільтруємо дані для конкретної метрики
    const filteredData = data.filter(item => item.metric_name === metricType);

    // Підготовка даних для grouped bar chart
    const chartData = filteredData.map(item => ({
        metric: item.metric_name.replace(' Ratio', ''),
        Portfolio: item.portfolio_value,
        BTC: item.benchmark_value
    }));

    if (chartData.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Risk-Adjusted Metrics</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    No data available for {metricType}
                </div>
            </Card>
        );
    }

    return (
        <Card className="p-6">
            <style>{`
                .risk-adjusted-chart svg,
                .risk-adjusted-chart .recharts-wrapper,
                .risk-adjusted-chart .recharts-surface,
                .risk-adjusted-chart .recharts-wrapper:hover,
                .risk-adjusted-chart .recharts-surface:hover {
                    background: transparent !important;
                    filter: none !important;
                    opacity: 1 !important;
                }
                .risk-adjusted-chart .recharts-bar-rectangle:hover {
                    opacity: 1 !important;
                    fill-opacity: 1 !important;
                }
            `}</style>
            {showTitle && <h3 className="text-lg font-semibold mb-4">Risk-Adjusted Comparison</h3>}
            <div className="mb-4">
                <div className="text-sm text-text-secondary">
                    {translations.charts.riskAdjusted.subtitle[language]}
                </div>
            </div>
            <div className="risk-adjusted-chart">
                <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                    <BarChart data={chartData} barGap={0} barCategoryGap="20%">
                        <Tooltip content={<CustomTooltip />} cursor={false} />
                        <Legend />
                        <Bar dataKey="Portfolio" fill="#8b5cf6" name="Portfolio" isAnimationActive={false} activeBar={{}} maxBarSize={64}>
                            <LabelList dataKey="Portfolio" position="top" style={{ fontSize: '11px', fill: '#8b5cf6' }} />
                        </Bar>
                        <Bar dataKey="BTC" fill="#64748b" name="BTC" isAnimationActive={false} activeBar={{}} maxBarSize={64}>
                            <LabelList dataKey="BTC" position="top" style={{ fontSize: '11px', fill: '#64748b' }} />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
