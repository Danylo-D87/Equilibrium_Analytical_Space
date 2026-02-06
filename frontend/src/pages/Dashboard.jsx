import React, { useEffect, useState } from 'react';
import { tradeService } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import MetricsGrid from '../components/dashboard/MetricsGrid';
import AssetsExposure from '../components/dashboard/AssetsExposure';
import LiveAssetsExposure from '../components/dashboard/LiveAssetsExposure';
import FilterSidebar from '../components/dashboard/FilterSidebar';
import TradesTable from '../components/dashboard/TradesTable';
import TradeFormModal from '../components/dashboard/TradeFormModal';
import TradeViewModal from '../components/dashboard/TradeViewModal';
import ChartCardModal from '../components/dashboard/ChartCardModal';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { useDisplayMode } from '../context/DisplayModeContext';

const Dashboard = () => {
    const { displayMode } = useDisplayMode();
    const [metrics, setMetrics] = useState(null);
    const [equityData, setEquityData] = useState([]);
    const [trades, setTrades] = useState([]);
    const [exposureData, setExposureData] = useState([]);
    const [alphaCurveData, setAlphaCurveData] = useState([]);
    const [drawdownData, setDrawdownData] = useState([]);
    const [rollingMetricsData, setRollingMetricsData] = useState([]);
    const [dailyReturnsData, setDailyReturnsData] = useState([]);
    const [rollingWinRateData, setRollingWinRateData] = useState([]);
    const [rMultipleData, setRMultipleData] = useState([]);
    const [riskAdjustedData, setRiskAdjustedData] = useState([]);
    const [navHistoryData, setNavHistoryData] = useState([]);
    const [rollingInfoRatioData, setRollingInfoRatioData] = useState([]);
    const [expectedVsActualData, setExpectedVsActualData] = useState([]);
    const [comparativeDrawdownData, setComparativeDrawdownData] = useState([]);
    const [navVsHWMData, setNavVsHWMData] = useState([]);
    const [rollingTEData, setRollingTEData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [chartsLoading, setChartsLoading] = useState(true);
    const [filters, setFilters] = useState({});
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [selectedTrade, setSelectedTrade] = useState(null);
    const [activeTab, setActiveTab] = useState('main'); // 'main' or 'trades'
    const [showEquityCurveModal, setShowEquityCurveModal] = useState(false);

    useEffect(() => {
        fetchData();
    }, [filters]);

    const fetchData = async () => {
        if (!metrics) setLoading(true);

        try {
            const filterParams = {
                ...(filters.type?.length > 0 && { type: filters.type }),
                ...(filters.style?.length > 0 && { style: filters.style }),
                ...(filters.date_from && { date_from: filters.date_from }),
                ...(filters.date_to && { date_to: filters.date_to }),
                ...(filters.portfolio_id && { portfolio_id: filters.portfolio_id })
            };

            // Основні дані
            const [metricsRes, equityRes, tradesRes, exposureRes] = await Promise.all([
                tradeService.getMetrics(filterParams),
                tradeService.getEquityCurve(filterParams),
                tradeService.getAll(filterParams),
                tradeService.getAssetsExposure(filterParams)
            ]);

            setMetrics(metricsRes.data);
            setEquityData(equityRes.data);
            const sortedTrades = tradesRes.data.sort((a, b) => {
                const dateA = new Date(a.date || a.trade_date);
                const dateB = new Date(b.date || b.trade_date);
                return dateB - dateA;
            });
            setTrades(sortedTrades);
            setExposureData(exposureRes.data);

            // Нові графіки (паралельно, щоб не блокувати головні дані)
            setChartsLoading(true);
            Promise.all([
                tradeService.getAlphaCurve(filterParams),
                tradeService.getDrawdownChart(filterParams),
                tradeService.getRollingMetrics(filterParams),
                tradeService.getDailyReturns(filterParams),
                tradeService.getRollingWinRate(filterParams),
                tradeService.getRMultipleDistribution(filterParams),
                tradeService.getRiskAdjustedComparison(filterParams),
                tradeService.getNAVHistory(filterParams),
                tradeService.getRollingInformationRatio(filterParams),
                tradeService.getExpectedVsActualReturn(filterParams),
                tradeService.getComparativeDrawdown(filterParams),
                tradeService.getNAVvsHighWatermark(filterParams),
                tradeService.getRollingTrackingError(filterParams)
            ]).then(([alphaRes, ddRes, rollingRes, returnsRes, winRateRes, rMultipleRes, riskAdjustedRes, navHistoryRes, rollingIRRes, expectedVsActualRes, compDrawdownRes, navVsHWMRes, rollingTERes]) => {
                setAlphaCurveData(alphaRes.data);
                setDrawdownData(ddRes.data);
                setRollingMetricsData(rollingRes.data);
                setDailyReturnsData(returnsRes.data);
                setRollingWinRateData(winRateRes.data);
                setRMultipleData(rMultipleRes.data);
                setRiskAdjustedData(riskAdjustedRes.data);
                setNavHistoryData(navHistoryRes.data);
                setRollingInfoRatioData(rollingIRRes.data);
                setExpectedVsActualData(expectedVsActualRes.data);
                setComparativeDrawdownData(compDrawdownRes.data);
                setNavVsHWMData(navVsHWMRes.data);
                setRollingTEData(rollingTERes.data);
                setChartsLoading(false);
            }).catch(err => {
                console.error('Failed to fetch chart data:', err);
                setChartsLoading(false);
            });

        } catch (error) {
            console.error("Failed to fetch dashboard data:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleTradeClick = (trade) => {
        setSelectedTrade(trade);
        setIsViewModalOpen(true);
    };

    const handleAddTrade = () => {
        setSelectedTrade(null);
        setIsCreateModalOpen(true);
    };

    if (loading && !metrics) {
        return (
            <div className="flex items-center justify-center h-[50vh]">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
            </div>
        );
    }

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-surface border border-border p-3 shadow-xl">
                    <p className="text-[10px] uppercase tracking-wider text-text-secondary mb-2">
                        {new Date(payload[0].payload.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                        })}
                    </p>
                    {payload.map((entry, index) => {
                        const value = entry.value;
                        const displayValue = displayMode === 'percentage' && metrics?.initial_balance
                            ? `${((value - metrics.initial_balance) / metrics.initial_balance * 100).toFixed(2)}%`
                            : `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

                        return (
                            <p key={index} className="text-sm font-mono font-medium" style={{ color: entry.color }}>
                                {entry.name}: <span className="text-text-primary">{displayValue}</span>
                            </p>
                        );
                    })}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="relative min-h-screen">
            {/* Main Content */}
            <div className="pr-[300px] space-y-8 pb-12">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-3">
                        <h1 className="text-xl font-medium text-text-primary uppercase tracking-widest">
                            Equilibrium
                        </h1>
                        <p className="text-xs text-text-muted tracking-wide uppercase">
                            Analytical Space
                        </p>
                    </div>
                </div>

                {/* Tab Content */}
                {activeTab === 'main' ? (
                    /* Main Tab - Analytics */
                    <>
                        {/* Top Section: Equity Curve + Metrics Grid */}
                        <div className="grid grid-cols-2 gap-6">
                            {/* Left: Equity Curve */}
                            <div
                                className="bg-surface border border-border p-6 rounded-sm cursor-pointer hover:border-text-secondary transition-colors duration-300"
                                onClick={() => setShowEquityCurveModal(true)}
                            >
                                <div className="mb-4 flex justify-between items-end">
                                    <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">
                                        Equity Curve
                                    </h2>
                                </div>

                                <div className="w-full">
                                    <ResponsiveContainer width="100%" height={520}>
                                        <LineChart data={equityData}>
                                            <CartesianGrid stroke="#262626" vertical={false} strokeDasharray="3 3" />
                                            <XAxis
                                                dataKey="date"
                                                stroke="#525252"
                                                tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                fontSize={10}
                                                tickLine={false}
                                                axisLine={false}
                                                dy={10}
                                            />
                                            <YAxis
                                                stroke="#525252"
                                                fontSize={10}
                                                tickLine={false}
                                                axisLine={false}
                                                tickFormatter={(val) => {
                                                    if (displayMode === 'percentage' && metrics?.initial_balance) {
                                                        const percent = ((val - metrics.initial_balance) / metrics.initial_balance * 100);
                                                        return `${percent.toFixed(0)}%`;
                                                    }
                                                    return `$${(val / 1000).toFixed(0)}k`;
                                                }}
                                                dx={-10}
                                                domain={['dataMin - 5000', 'dataMax + 5000']}
                                            />
                                            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#262626' }} />
                                            <Legend
                                                iconType="rect"
                                                wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.1em', paddingTop: '20px' }}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="portfolio_nav"
                                                name="Portfolio"
                                                stroke="#e5e5e5"
                                                strokeWidth={1.5}
                                                dot={false}
                                                activeDot={{ r: 4, fill: '#e5e5e5', stroke: '#000' }}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="benchmark_nav"
                                                name="Benchmark (BTC)"
                                                stroke="#525252"
                                                strokeWidth={1.5}
                                                strokeDasharray="4 4"
                                                dot={false}
                                                activeDot={{ r: 4, fill: '#525252' }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Right: Metrics Grid */}
                            <div>
                                <MetricsGrid
                                    metrics={metrics}
                                    alphaCurveData={alphaCurveData}
                                    drawdownData={drawdownData}
                                    rollingMetricsData={rollingMetricsData}
                                    dailyReturnsData={dailyReturnsData}
                                    rollingWinRateData={rollingWinRateData}
                                    rMultipleData={rMultipleData}
                                    riskAdjustedData={riskAdjustedData}
                                    navHistoryData={navHistoryData}
                                    rollingInfoRatioData={rollingInfoRatioData}
                                    expectedVsActualData={expectedVsActualData}
                                    comparativeDrawdownData={comparativeDrawdownData}
                                    navVsHWMData={navVsHWMData}
                                    rollingTEData={rollingTEData}
                                    chartsLoading={chartsLoading}
                                />
                            </div>
                        </div>

                        {/* Assets Exposure */}
                        <AssetsExposure exposureData={exposureData} loading={loading} metrics={metrics} />
                    </>
                ) : activeTab === 'trades' ? (
                    /* Trades Tab - Full Trades List */
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">
                                Trades
                            </h2>
                        </div>
                        <TradesTable
                            trades={trades}
                            loading={loading}
                            onTradeClick={handleTradeClick}
                            metrics={metrics}
                        />
                    </div>
                ) : (
                    /* Live Tab - Live Assets Exposure */
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">
                                Live Dashboard
                            </h2>
                        </div>
                        <LiveAssetsExposure trades={trades} loading={loading} metrics={metrics} />
                    </div>
                )}
            </div>

            {/* Right Sidebar - Fixed */}
            <div className="fixed right-0 top-0 h-screen w-[300px] bg-background border-l border-border z-50">
                <FilterSidebar
                    filters={filters}
                    setFilters={setFilters}
                    onAddTradeClick={handleAddTrade}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                />
            </div>

            <TradeFormModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSuccess={fetchData}
            />

            <TradeViewModal
                isOpen={isViewModalOpen}
                onClose={() => setIsViewModalOpen(false)}
                onSuccess={fetchData}
                trade={selectedTrade}
            />

            <ChartCardModal
                isOpen={showEquityCurveModal}
                onClose={() => setShowEquityCurveModal(false)}
                title="Equity Curve"
            >
                <div className="h-[500px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={equityData}>
                            <CartesianGrid stroke="#262626" vertical={false} strokeDasharray="3 3" strokeWidth={1.5} />
                            <XAxis
                                dataKey="date"
                                stroke="#525252"
                                tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                dy={10}
                                strokeWidth={2}
                                interval="preserveStartEnd"
                                minTickGap={50}
                            />
                            <YAxis
                                stroke="#525252"
                                fontSize={14}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={(val) => {
                                    if (displayMode === 'percentage' && metrics?.initial_balance) {
                                        const percent = ((val - metrics.initial_balance) / metrics.initial_balance * 100);
                                        return `${percent.toFixed(0)}%`;
                                    }
                                    return `$${(val / 1000).toFixed(0)}k`;
                                }}
                                dx={-10}
                                domain={['auto', 'auto']}
                                tickCount={8}
                                strokeWidth={2}
                            />
                            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#262626', strokeWidth: 2 }} />
                            <Legend
                                iconType="rect"
                                wrapperStyle={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.1em', paddingTop: '20px', fontWeight: 600 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="portfolio_nav"
                                name="Portfolio"
                                stroke="#e5e5e5"
                                strokeWidth={3}
                                dot={false}
                                activeDot={{ r: 6, fill: '#e5e5e5', stroke: '#000', strokeWidth: 2 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="benchmark_nav"
                                name="Benchmark (BTC)"
                                stroke="#525252"
                                strokeWidth={3}
                                strokeDasharray="6 6"
                                dot={false}
                                activeDot={{ r: 6, fill: '#525252', strokeWidth: 2 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </ChartCardModal>
        </div>
    );
};

export default Dashboard;
