import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card } from '../ui/Card';

export default function NAVvsHighWatermarkChart({ data, isLoading, showTitle = true }) {
    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">NAV vs High Watermark</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">NAV vs High Watermark</h3>}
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
                    {payload.map((entry, index) => (
                        <p key={index} className="text-sm font-semibold" style={{ color: entry.color }}>
                            {entry.name}: ${entry.value.toLocaleString()}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const lastPoint = data[data.length - 1];
    const isInDrawdown = lastPoint.nav < lastPoint.high_watermark;

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">NAV vs High Watermark</h3>}
            <div className="mb-4">
                <div className="text-2xl font-bold" style={{ color: isInDrawdown ? '#ef4444' : '#10b981' }}>
                    {isInDrawdown ? 'In Drawdown' : 'At Peak'}
                </div>
                <div className="text-sm text-text-secondary">
                    NAV: ${lastPoint.nav.toLocaleString()} | HWM: ${lastPoint.high_watermark.toLocaleString()}
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <AreaChart data={data}>
                    <defs>
                        <linearGradient id="navGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <XAxis
                        dataKey="date"
                        style={{ fontSize: '10px' }}
                        tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis
                        style={{ fontSize: '10px' }}
                        tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Area
                        type="monotone"
                        dataKey="nav"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#navGradient)"
                        name="NAV"
                    />
                    <Area
                        type="monotone"
                        dataKey="high_watermark"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        fill="none"
                        strokeDasharray="5 5"
                        name="High Watermark"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </Card>
    );
}
