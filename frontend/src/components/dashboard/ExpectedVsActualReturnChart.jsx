import { BarChart, Bar, XAxis, Tooltip, Legend, ResponsiveContainer, LabelList } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function ExpectedVsActualReturnChart({ data, isLoading, showTitle = true }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Expected vs Actual Return</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Expected vs Actual Return</h3>}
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
                    <p className="text-sm font-semibold" style={{ color: payload[0].fill }}>
                        {payload[0].value.toFixed(2)}%
                    </p>
                </div>
            );
        }
        return null;
    };

    const chartData = data.map(item => ({
        metric: item.metric_name.replace(' Return', ''),
        value: item.return_value
    }));

    return (
        <Card className="p-6">
            <style>{`
                .expected-actual-chart svg,
                .expected-actual-chart .recharts-wrapper,
                .expected-actual-chart .recharts-surface,
                .expected-actual-chart .recharts-wrapper:hover,
                .expected-actual-chart .recharts-surface:hover {
                    background: transparent !important;
                    filter: none !important;
                    opacity: 1 !important;
                }
            `}</style>
            {showTitle && <h3 className="text-lg font-semibold mb-4">Expected vs Actual Return</h3>}
            <div className="mb-4">
                <div className="text-sm text-text-secondary">
                    {translations.charts.expectedVsActual.subtitle[language]}
                </div>
            </div>
            <div className="expected-actual-chart">
                <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                    <BarChart data={chartData} barGap={0} barCategoryGap="20%">
                        <Tooltip content={<CustomTooltip />} cursor={false} />
                        <Bar dataKey="value" fill="#8b5cf6" name="Return %" isAnimationActive={false} activeBar={{}} maxBarSize={64}>
                            <LabelList dataKey="value" position="top" style={{ fontSize: '11px', fill: '#8b5cf6' }} formatter={(val) => `${val.toFixed(2)}%`} />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
