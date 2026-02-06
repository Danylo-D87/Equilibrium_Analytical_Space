import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function RMultipleDistributionChart({ data, isLoading, showTitle = true }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">R-Multiple Distribution</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">R-Multiple Distribution</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    No data available
                </div>
            </Card>
        );
    }

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="bg-surface border border-text-muted/20 rounded-lg shadow-2xl px-3 py-2">
                    <p className="text-sm font-semibold text-text-primary mb-1">{data.r_bucket}</p>
                    <p className="text-sm text-text-secondary">
                        Count: {data.count}
                    </p>
                    <p className="text-sm text-text-secondary">
                        {data.percentage.toFixed(1)}% of trades
                    </p>
                </div>
            );
        }
        return null;
    };

    const getBarColor = (r_bucket) => {
        if (r_bucket.includes('>3R') || r_bucket.includes('2R to 3R')) return '#22c55e';
        if (r_bucket.includes('1R to 2R')) return '#86efac';
        if (r_bucket.includes('0R to 1R')) return '#fde047';
        if (r_bucket.includes('-1R to 0R')) return '#fb923c';
        return '#ef4444';
    };

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">R-Multiple Distribution</h3>}
            <div className="mb-4">
                <div className="text-sm text-text-secondary">
                    {translations.charts.rMultiple.subtitle[language]}
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <BarChart data={data}>
                    <XAxis
                        dataKey="r_bucket"
                        style={{ fontSize: '11px' }}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                    />
                    <YAxis
                        label={{ value: translations.charts.rMultiple.yAxisLabel[language], angle: -90, position: 'insideLeft', style: { fontSize: '12px' } }}
                        style={{ fontSize: '12px' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar
                        dataKey="count"
                        name="Trades"
                    >
                        {data.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={getBarColor(entry.r_bucket)} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </Card>
    );
}
