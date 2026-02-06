import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const PairConcentrationChart = ({ exposureData, loading }) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!exposureData || exposureData.length === 0) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-sm text-text-secondary">No data available</div>
            </div>
        );
    }

    // Підготовка даних для Pie chart
    const totalTrades = exposureData.reduce((sum, item) => sum + item.total_trades, 0);

    const chartData = exposureData.map(item => ({
        name: item.pair,
        value: item.total_trades,
        percentage: ((item.total_trades / totalTrades) * 100).toFixed(1),
        profit: item.total_profit,
        longCount: item.long_count,
        shortCount: item.short_count,
        winRate: item.win_rate
    })).sort((a, b) => b.value - a.value); // Сортуємо від найбільшого до найменшого

    // Кольори для кожного сегмента
    const COLORS = [
        '#3b82f6', // blue
        '#8b5cf6', // purple
        '#ec4899', // pink
        '#f59e0b', // amber
        '#10b981', // green
        '#06b6d4', // cyan
        '#f97316', // orange
        '#6366f1', // indigo
    ];

    // Custom Tooltip
    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="bg-surface px-3 py-2 rounded-lg border border-text-muted/20 shadow-lg">
                    <p className="text-sm font-semibold text-text-primary mb-1">{data.name}</p>
                    <div className="space-y-0.5">
                        <p className="text-xs text-text-secondary">
                            Trades: <span className="text-text-primary font-medium">{data.value}</span> ({data.percentage}%)
                        </p>
                        <p className="text-xs text-text-secondary">
                            Long/Short: <span className="text-text-primary font-medium">{data.longCount}/{data.shortCount}</span>
                        </p>
                        <p className="text-xs text-text-secondary">
                            P&L: <span className={`font-medium ${data.profit >= 0 ? 'text-success-fg' : 'text-error-fg'}`}>
                                ${data.profit.toFixed(2)}
                            </span>
                        </p>
                        <p className="text-xs text-text-secondary">
                            Win Rate: <span className="text-text-primary font-medium">{data.winRate.toFixed(1)}%</span>
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    // Custom Label для відображення на самих сегментах
    const renderLabel = (entry) => {
        if (parseFloat(entry.percentage) < 5) return ''; // Не показуємо label для дуже малих сегментів
        return `${entry.name} ${entry.percentage}%`;
    };

    return (
        <div className="w-full h-80">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={renderLabel}
                        outerRadius={100}
                        innerRadius={60} // Donut chart
                        fill="#8884d8"
                        dataKey="value"
                        paddingAngle={2}
                    >
                        {chartData.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={COLORS[index % COLORS.length]}
                                stroke="rgba(255,255,255,0.1)"
                                strokeWidth={1}
                            />
                        ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        verticalAlign="bottom"
                        height={36}
                        formatter={(value, entry) => {
                            const data = chartData.find(d => d.name === value);
                            return `${value} (${data?.percentage}%)`;
                        }}
                        wrapperStyle={{
                            fontSize: '12px',
                            color: '#94a3b8'
                        }}
                    />
                </PieChart>
            </ResponsiveContainer>

            {/* Summary below chart */}
            <div className="mt-4 pt-4 border-t border-border text-center">
                <p className="text-xs text-text-muted">
                    Total Trades: <span className="text-text-primary font-semibold">{totalTrades}</span>
                    {' • '}
                    Pairs Traded: <span className="text-text-primary font-semibold">{chartData.length}</span>
                </p>
            </div>
        </div>
    );
};

export default PairConcentrationChart;
