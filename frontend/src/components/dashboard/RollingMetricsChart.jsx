import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card } from '../ui/Card';

export default function RollingMetricsChart({ data, isLoading, showTitle = true }) {
    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Metrics (30D Window)</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Metrics (30D Window)</h3>}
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
                    {payload.map((entry, index) => (
                        <p key={index} className="text-sm font-semibold" style={{ color: entry.color }}>
                            {entry.name}: {entry.value?.toFixed(4) ?? 'N/A'}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const lastPoint = data[data.length - 1] || {};

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">Rolling Metrics</h3>}
            <div className="mb-4 grid grid-cols-3 gap-4">
                <div>
                    <div className="text-xs text-text-muted uppercase tracking-wider">Beta</div>
                    <div className="text-2xl font-bold text-blue-500">
                        {lastPoint.rolling_beta?.toFixed(3) ?? 'N/A'}
                    </div>
                </div>
                <div>
                    <div className="text-xs text-text-muted uppercase tracking-wider">Correlation</div>
                    <div className="text-2xl font-bold text-purple-500">
                        {lastPoint.rolling_correlation?.toFixed(3) ?? 'N/A'}
                    </div>
                </div>
                <div>
                    <div className="text-xs text-text-muted uppercase tracking-wider">Sharpe</div>
                    <div className="text-2xl font-bold text-green-500">
                        {lastPoint.rolling_sharpe?.toFixed(2) ?? 'N/A'}
                    </div>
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
                        yAxisId="left"
                        style={{ fontSize: '12px' }}
                    />
                    <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[-1, 1]}
                        style={{ fontSize: '12px' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <ReferenceLine yAxisId="left" y={1} stroke="#6b7280" strokeDasharray="3 3" />
                    <ReferenceLine yAxisId="right" y={0} stroke="#6b7280" strokeDasharray="3 3" />
                    <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="rolling_beta"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={false}
                        name="Beta"
                    />
                    <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="rolling_correlation"
                        stroke="#a855f7"
                        strokeWidth={2}
                        dot={false}
                        name="Correlation"
                    />
                </LineChart>
            </ResponsiveContainer>
        </Card >
    );
}
