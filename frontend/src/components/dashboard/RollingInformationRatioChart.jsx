import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function RollingInformationRatioChart({ data, isLoading, showTitle = true }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Information Ratio</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Information Ratio</h3>}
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
                    <p className="text-xs text-text-secondary mb-1">
                        {new Date(payload[0].payload.date).toLocaleDateString()}
                    </p>
                    <p className="text-sm font-semibold text-blue-400">
                        IR: {payload[0].value.toFixed(2)}
                    </p>
                </div>
            );
        }
        return null;
    };

    const lastPoint = data[data.length - 1];

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Information Ratio</h3>}
            <div className="mb-4">
                <div className="text-2xl font-bold text-blue-400">
                    {lastPoint.information_ratio.toFixed(2)}
                </div>
                <div className="text-sm text-text-secondary">
                    {translations.charts.rollingInformationRatio.subtitle[language]}
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <LineChart data={data}>
                    <XAxis
                        dataKey="date"
                        style={{ fontSize: '10px' }}
                        tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis style={{ fontSize: '10px' }} />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                    <Line
                        type="monotone"
                        dataKey="information_ratio"
                        stroke="#60a5fa"
                        strokeWidth={2}
                        dot={false}
                        name="Information Ratio"
                    />
                </LineChart>
            </ResponsiveContainer>
        </Card>
    );
}
