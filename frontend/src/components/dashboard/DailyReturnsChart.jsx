import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, Cell } from 'recharts';
import { Card } from '../ui/Card';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

export default function DailyReturnsChart({ data, isLoading }) {
    const { language } = useUserSettings();

    if (isLoading) {
        return (
            <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Daily Returns (Volatility)</h3>
                <div className="h-64 flex items-center justify-center text-gray-500">
                    Loading...
                </div>
            </Card>
        );
    }

    if (!data || data.length === 0) {
        return (
            <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Daily Returns (Volatility)</h3>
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
                        <p key={index} className="text-sm font-semibold" style={{ color: entry.fill }}>
                            {entry.name}: {entry.value >= 0 ? '+' : ''}{entry.value.toFixed(2)}%
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    // Розрахунок статистики
    const portfolioReturns = data.map(d => d.portfolio_return);
    const avgReturn = portfolioReturns.reduce((a, b) => a + b, 0) / portfolioReturns.length;
    const volatility = Math.sqrt(
        portfolioReturns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / portfolioReturns.length
    );
    const maxReturn = Math.max(...portfolioReturns);
    const minReturn = Math.min(...portfolioReturns);

    return (
        <Card className="p-6">
            <div className="mb-4">
                <h3 className="text-lg font-semibold">Daily Returns (Volatility)</h3>
                <p className="text-sm text-gray-600 mt-1">
                    {translations.charts.dailyReturns.subtitle[language]}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-4">
                    <div>
                        <span className="text-xs text-gray-500">Avg Daily:</span>
                        <span className={`ml-2 font-bold ${avgReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {avgReturn >= 0 ? '+' : ''}{avgReturn.toFixed(2)}%
                        </span>
                    </div>
                    <div>
                        <span className="text-xs text-gray-500">Volatility:</span>
                        <span className="ml-2 font-bold text-blue-600">
                            {volatility.toFixed(2)}%
                        </span>
                    </div>
                    <div>
                        <span className="text-xs text-gray-500">Range:</span>
                        <span className="ml-2 text-sm">
                            <span className="text-red-600">{minReturn.toFixed(1)}%</span>
                            {' / '}
                            <span className="text-green-600">+{maxReturn.toFixed(1)}%</span>
                        </span>
                    </div>
                </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data}>
                    <XAxis
                        dataKey="date"
                        tickFormatter={formatXAxis}
                        style={{ fontSize: '11px' }}
                        interval={Math.floor(data.length / 10)}
                    />
                    <YAxis
                        tickFormatter={(value) => `${value}%`}
                        style={{ fontSize: '12px' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <ReferenceLine y={0} stroke="#6b7280" />
                    <Bar dataKey="portfolio_return" name="Portfolio" radius={[2, 2, 0, 0]}>
                        {data.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.portfolio_return >= 0 ? '#10b981' : '#ef4444'} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 text-xs text-gray-500 text-center">
                {volatility < 1 ? translations.charts.dailyReturns.stableTrading[language] : volatility < 2 ? translations.charts.dailyReturns.moderateVolatility[language] : translations.charts.dailyReturns.highVolatility[language]}
            </div>
        </Card>
    );
}
