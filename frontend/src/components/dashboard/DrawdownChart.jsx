import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card } from '../ui/Card';

export default function DrawdownChart({ data, isLoading, showTitle = true }) {
    if (isLoading) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Drawdown (Underwater Chart)</h3>}
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                {showTitle && <h3 className="text-lg font-semibold mb-4">Drawdown (Underwater Chart)</h3>}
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
                            {entry.name}: {entry.value.toFixed(2)}%
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const currentPortfolioDD = data[data.length - 1]?.portfolio_drawdown || 0;
    const currentBtcDD = data[data.length - 1]?.benchmark_drawdown || 0;

    return (
        <Card className="p-6">
            {showTitle && <h3 className="text-lg font-semibold mb-4">Drawdown (Underwater Chart)</h3>}
            <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                    <div className="text-xs text-text-muted uppercase tracking-wider">Portfolio Drawdown</div>
                    <div className={`text-2xl font-bold ${Math.abs(currentPortfolioDD) < 5 ? 'text-success-fg' : Math.abs(currentPortfolioDD) < 15 ? 'text-yellow-500' : 'text-destructive-fg'}`}>
                        {currentPortfolioDD.toFixed(2)}%
                    </div>
                </div>
                <div>
                    <div className="text-xs text-text-muted uppercase tracking-wider">BTC Drawdown</div>
                    <div className="text-2xl font-bold text-orange-500">
                        {currentBtcDD.toFixed(2)}%
                    </div>
                </div>
            </div>
            <ResponsiveContainer width="100%" height={showTitle ? 300 : 400}>
                <AreaChart data={data}>
                    <defs>
                        <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorBenchmark" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <XAxis
                        dataKey="date"
                        tickFormatter={formatXAxis}
                        style={{ fontSize: '12px' }}
                    />
                    <YAxis
                        tickFormatter={(value) => `${value}%`}
                        style={{ fontSize: '12px' }}
                        domain={['auto', 0]}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <ReferenceLine y={0} stroke="#6b7280" />
                    <Area
                        type="monotone"
                        dataKey="portfolio_drawdown"
                        stroke="#3b82f6"
                        fillOpacity={1}
                        fill="url(#colorPortfolio)"
                        name="Portfolio DD"
                    />
                    <Area
                        type="monotone"
                        dataKey="benchmark_drawdown"
                        stroke="#f97316"
                        fillOpacity={1}
                        fill="url(#colorBenchmark)"
                        name="BTC DD"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </Card>
    );
}
