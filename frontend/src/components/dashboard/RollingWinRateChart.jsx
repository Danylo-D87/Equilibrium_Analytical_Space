import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card } from '../ui/Card';

export default function RollingWinRateChart({ data, isLoading, showTitle = true }) {
    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Win Rate</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Win Rate</h3>}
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
            const data = payload[0].payload;
            return (
                <div className="bg-surface border border-text-muted/20 rounded-lg shadow-2xl px-3 py-2">
                    <p className="text-xs text-text-secondary mb-1">{date.toLocaleDateString()}</p>
                    <p className="text-sm font-semibold text-blue-500">
                        Win Rate: {data.win_rate.toFixed(1)}%
                    </p>
                    <p className="text-xs text-text-secondary">
                        {data.winning_trades}W / {data.total_trades - data.winning_trades}L
                    </p>
                </div>
            );
        }
        return null;
    };

    const lastPoint = data[data.length - 1] || {};

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Win Rate</h3>}
            <div className="mb-4">
                <div className="text-2xl font-bold text-blue-500">
                    {lastPoint.win_rate?.toFixed(1)}%
                </div>
                <div className="text-sm text-text-secondary">
                    {lastPoint.winning_trades}W / {lastPoint.total_trades - lastPoint.winning_trades}L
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
                        domain={[0, 100]}
                        tickFormatter={(value) => `${value}%`}
                        style={{ fontSize: '12px' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <ReferenceLine y={50} stroke="#6b7280" strokeDasharray="3 3" />
                    <Line
                        type="monotone"
                        dataKey="win_rate"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={false}
                        name="Win Rate"
                    />
                </LineChart>
            </ResponsiveContainer>
        </Card>
    );
}
