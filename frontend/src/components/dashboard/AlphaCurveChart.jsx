import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function AlphaCurveChart({ data, isLoading, showTitle = true }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Alpha Curve (Excess Return)</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Alpha Curve (Excess Return)</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    No data available
                </div>
            </Card>
        );
    }

    const formatXAxis = (dateStr) => {
        const date = new Date(dateStr);
        return `${date.getMonth() + 1}/${date.getDate()}`;
    };

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const date = new Date(payload[0].payload.date);
            return (
                <div className="bg-surface border border-text-muted/20 rounded-lg shadow-2xl px-3 py-2">
                    <p className="text-xs text-text-secondary mb-1">{date.toLocaleDateString()}</p>
                    <p className={`text-sm font-semibold ${payload[0].value >= 0 ? 'text-success-fg' : 'text-destructive-fg'}`}>
                        Alpha: {payload[0].value >= 0 ? '+' : ''}{payload[0].value.toFixed(2)}%
                    </p>
                </div>
            );
        }
        return null;
    };

    const lastAlpha = data[data.length - 1]?.cumulative_alpha || 0;

    return (
        <Card className="p-6">
            {showTitle && (
                <>
                    <h3 className="text-lg font-semibold mb-4">Alpha Curve (Excess Return)</h3>
                </>
            )}
            <div className="mb-4">
                <div className="text-2xl font-bold" style={{ color: lastAlpha >= 0 ? '#22c55e' : '#ef4444' }}>
                    {lastAlpha >= 0 ? '+' : ''}{lastAlpha.toFixed(2)}%
                </div>
                <div className="text-sm text-text-secondary">
                    {lastAlpha >= 0 ? translations.charts.alphaCurve.above[language] : translations.charts.alphaCurve.below[language]}
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <LineChart data={data}>
                    <XAxis
                        dataKey="date"
                        tickFormatter={formatXAxis}
                        style={{ fontSize: '12px' }}
                    />
                    <YAxis
                        tickFormatter={(value) => `${value}%`}
                        style={{ fontSize: '12px' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={0} stroke="#6b7280" strokeDasharray="3 3" />
                    <Line
                        type="monotone"
                        dataKey="cumulative_alpha"
                        stroke={lastAlpha >= 0 ? '#10b981' : '#ef4444'}
                        strokeWidth={2.5}
                        dot={false}
                        name="Excess Return"
                    />
                </LineChart>
            </ResponsiveContainer>
        </Card>
    );
}
