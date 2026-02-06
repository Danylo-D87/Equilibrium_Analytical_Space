import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function RollingTrackingErrorChart({ data, isLoading, showTitle = true }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Tracking Error</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Tracking Error</h3>}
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
                    <p className="text-sm font-semibold text-orange-400">
                        TE: {payload[0].value.toFixed(2)}%
                    </p>
                </div>
            );
        }
        return null;
    };

    const lastPoint = data[data.length - 1];

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Tracking Error</h3>}
            <div className="mb-4">
                <div className="text-2xl font-bold text-orange-400">
                    {lastPoint.tracking_error.toFixed(2)}%
                </div>
                <div className="text-sm text-text-secondary">
                    {translations.charts.rollingTrackingError.subtitle[language]}
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <LineChart data={data}>
                    <XAxis
                        dataKey="date"
                        style={{ fontSize: '10px' }}
                        tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis
                        style={{ fontSize: '10px' }}
                        tickFormatter={(value) => `${value.toFixed(1)}%`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                        type="monotone"
                        dataKey="tracking_error"
                        stroke="#fb923c"
                        strokeWidth={2}
                        dot={false}
                        name="Tracking Error"
                    />
                </LineChart>
            </ResponsiveContainer>
        </Card>
    );
}
