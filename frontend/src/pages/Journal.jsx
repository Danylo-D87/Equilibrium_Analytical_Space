import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { tradeService, portfolioService } from '../services/api';
import TradesTable from '../components/dashboard/TradesTable';
import TradeViewModal from '../components/dashboard/TradeViewModal';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import Select from '../components/ui/Select';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';

const Journal = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const isOrphanMode = searchParams.get('orphan') === 'true';
    const isInactiveMode = searchParams.get('inactive') === 'true';

    const [trades, setTrades] = useState([]);
    const [portfolios, setPortfolios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedTrade, setSelectedTrade] = useState(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [reassignPortfolioId, setReassignPortfolioId] = useState('');
    const [reassignLoading, setReassignLoading] = useState(false);
    const [selectedTradeIds, setSelectedTradeIds] = useState([]);

    useEffect(() => {
        fetchData();
    }, [isOrphanMode, isInactiveMode]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [tradesRes, portfoliosRes] = await Promise.all([
                isOrphanMode
                    ? tradeService.getOrphanTrades()
                    : isInactiveMode
                        ? tradeService.getAll({ include_inactive: true })
                        : tradeService.getAll(),
                portfolioService.getAll()
            ]);

            let filteredTrades = tradesRes.data;

            // Фільтруємо трейди без активного портфелю
            if (isInactiveMode) {
                const activePortfolioIds = portfoliosRes.data
                    .filter(p => p.is_active)
                    .map(p => p.id);

                filteredTrades = tradesRes.data.filter(trade => {
                    if (!trade.portfolio_id) return true;
                    return !activePortfolioIds.includes(trade.portfolio_id);
                });
            }

            setTrades(filteredTrades);
            setPortfolios(portfoliosRes.data.filter(p => p.is_active));
        } catch (error) {
            console.error('Failed to fetch data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleTradeClick = (trade) => {
        setSelectedTrade(trade);
        setIsViewModalOpen(true);
    };

    const handleReassignTrades = async () => {
        if (!reassignPortfolioId || selectedTradeIds.length === 0) return;

        setReassignLoading(true);
        try {
            // Update each selected trade with new portfolio_id
            await Promise.all(
                selectedTradeIds.map(tradeId => {
                    const trade = trades.find(t => t.id === tradeId);
                    return tradeService.update(tradeId, {
                        ...trade,
                        portfolio_id: parseInt(reassignPortfolioId)
                    });
                })
            );
            // Refresh data
            await fetchData();
            setSelectedTradeIds([]);
            setReassignPortfolioId('');
        } catch (error) {
            console.error('Failed to reassign trades:', error);
        } finally {
            setReassignLoading(false);
        }
    };

    const toggleTradeSelection = (tradeId) => {
        setSelectedTradeIds(prev =>
            prev.includes(tradeId)
                ? prev.filter(id => id !== tradeId)
                : [...prev, tradeId]
        );
    };

    const selectAllTrades = () => {
        if (selectedTradeIds.length === trades.length) {
            setSelectedTradeIds([]);
        } else {
            setSelectedTradeIds(trades.map(t => t.id));
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-accent"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between bg-surface border border-border rounded-lg p-6">
                <div className="flex items-center gap-4">
                    {(isOrphanMode || isInactiveMode) && (
                        <button
                            onClick={() => navigate('/')}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-highlight hover:bg-surface-highlight/70 transition-colors text-text-muted hover:text-text-primary"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span className="text-sm font-medium">Назад</span>
                        </button>
                    )}
                    <div>
                        <h1 className="text-xl font-bold text-text-primary flex items-center gap-3 uppercase tracking-wider">
                            {(isOrphanMode || isInactiveMode) && <AlertTriangle className="w-5 h-5 text-orange-500" />}
                            {isOrphanMode ? 'Трейди без портфеля' :
                                isInactiveMode ? 'Трейди без активного портфелю' :
                                    'Журнал угод'}
                        </h1>
                        <p className="text-text-muted text-xs mt-1 uppercase tracking-wider">
                            {isOrphanMode
                                ? `${trades.length} трейдів не прив'язані до жодного активного портфеля`
                                : isInactiveMode
                                    ? `${trades.length} трейдів без активного портфелю`
                                    : `Всього ${trades.length} угод`
                            }
                        </p>
                    </div>
                </div>
                <button
                    onClick={fetchData}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-highlight hover:bg-primary/10 transition-colors text-text-muted hover:text-primary border border-border hover:border-primary/30"
                >
                    <RefreshCw className="w-4 h-4" />
                    <span className="text-xs font-semibold uppercase tracking-wider">Оновити</span>
                </button>
            </div>

            {/* Orphan Mode: Reassign Section */}
            {(isOrphanMode || isInactiveMode) && trades.length > 0 && (
                <Card className="border-orange-500/20 bg-orange-500/5">
                    <CardHeader>
                        <CardTitle className="text-sm font-bold flex items-center gap-2 uppercase tracking-widest text-orange-400">
                            <AlertTriangle className="w-4 h-4" />
                            Призначити портфель
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="flex-1 min-w-[200px]">
                                <label className="block text-xs text-text-muted mb-2 uppercase tracking-wider font-semibold">
                                    Обрати портфель
                                </label>
                                <Select
                                    value={reassignPortfolioId}
                                    onChange={setReassignPortfolioId}
                                    options={[
                                        { value: '', label: 'Оберіть портфель...' },
                                        ...portfolios.map(p => ({ value: p.id.toString(), label: p.name }))
                                    ]}
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={selectAllTrades}
                                    className="px-4 py-2 rounded-lg bg-surface-highlight hover:bg-surface-highlight/70 transition-colors text-xs font-semibold uppercase tracking-wider text-text-muted hover:text-text-primary border border-border"
                                >
                                    {selectedTradeIds.length === trades.length ? 'Зняти все' : 'Обрати все'}
                                </button>
                                <button
                                    onClick={handleReassignTrades}
                                    disabled={!reassignPortfolioId || selectedTradeIds.length === 0 || reassignLoading}
                                    className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 transition-colors text-xs font-bold uppercase tracking-widest text-black disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {reassignLoading ? 'Призначення...' : `Призначити (${selectedTradeIds.length})`}
                                </button>
                            </div>
                        </div>
                        {selectedTradeIds.length > 0 && (
                            <p className="text-xs text-text-muted mt-3 uppercase tracking-wider">
                                Обрано {selectedTradeIds.length} з {trades.length} трейдів
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Trades Table */}
            {trades.length > 0 ? (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-surface-highlight/50 border-b border-border">
                                    <tr>
                                        {(isOrphanMode || isInactiveMode) && (
                                            <th className="px-4 py-3 text-left">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTradeIds.length === trades.length}
                                                    onChange={selectAllTrades}
                                                    className="rounded border-border bg-surface-highlight cursor-pointer"
                                                />
                                            </th>
                                        )}
                                        <th className="px-4 py-3 text-left text-[11px] font-bold text-text-muted uppercase tracking-widest">Дата</th>
                                        <th className="px-4 py-3 text-left text-[11px] font-bold text-text-muted uppercase tracking-widest">Пара</th>
                                        <th className="px-4 py-3 text-left text-[11px] font-bold text-text-muted uppercase tracking-widest">Портфель</th>
                                        <th className="px-4 py-3 text-left text-[11px] font-bold text-text-muted uppercase tracking-widest">Напрям</th>
                                        <th className="px-4 py-3 text-left text-[11px] font-bold text-text-muted uppercase tracking-widest">Статус</th>
                                        <th className="px-4 py-3 text-right text-[11px] font-bold text-text-muted uppercase tracking-widest">Ризик</th>
                                        <th className="px-4 py-3 text-right text-[11px] font-bold text-text-muted uppercase tracking-widest">P&L</th>
                                        <th className="px-4 py-3 text-right text-[11px] font-bold text-text-muted uppercase tracking-widest">R</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {trades.map((trade) => (
                                        <tr
                                            key={trade.id}
                                            className="border-b border-border/50 hover:bg-surface-highlight/30 cursor-pointer transition-all duration-150"
                                            onClick={() => !(isOrphanMode || isInactiveMode) && handleTradeClick(trade)}
                                        >
                                            {(isOrphanMode || isInactiveMode) && (
                                                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedTradeIds.includes(trade.id)}
                                                        onChange={() => toggleTradeSelection(trade.id)}
                                                        className="rounded border-border"
                                                    />
                                                </td>
                                            )}
                                            <td className="px-4 py-3 text-xs text-text-muted font-mono">
                                                {new Date(trade.date).toLocaleDateString('uk-UA')}
                                            </td>
                                            <td className="px-4 py-3 text-sm font-bold text-text-primary tracking-wider">
                                                {trade.pair}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-text-muted uppercase tracking-wider">
                                                {trade.portfolio_name || '-'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider ${trade.direction === 'Long'
                                                    ? 'bg-green-500/10 text-green-400 border border-green-500/30'
                                                    : 'bg-red-500/10 text-red-400 border border-red-500/30'
                                                    }`}>
                                                    {trade.direction}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider ${trade.status === 'TP' ? 'bg-green-500/10 text-green-400 border border-green-500/30' :
                                                    trade.status === 'SL' ? 'bg-red-500/10 text-red-400 border border-red-500/30' :
                                                        'bg-gray-500/10 text-gray-400 border border-gray-500/30'
                                                    }`}>
                                                    {trade.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-right text-text-muted font-mono">
                                                ${trade.risk_amount?.toFixed(2)}
                                            </td>
                                            <td className={`px-4 py-3 text-sm text-right font-mono font-bold ${trade.profit_amount > 0 ? 'text-green-400' :
                                                trade.profit_amount < 0 ? 'text-red-400' : 'text-text-muted'
                                                }`}>
                                                {trade.profit_amount > 0 ? '+' : ''}{trade.profit_amount?.toFixed(2)}
                                            </td>
                                            <td className={`px-4 py-3 text-sm text-right font-mono font-bold ${trade.profit_amount > 0 ? 'text-green-400' :
                                                trade.profit_amount < 0 ? 'text-red-400' : 'text-text-muted'
                                                }`}>
                                                {trade.risk_amount ? (trade.profit_amount / trade.risk_amount).toFixed(2) : '0.00'}R
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <Card className="border-border/50">
                    <CardContent className="py-16 text-center">
                        <p className="text-text-muted text-sm uppercase tracking-widest">
                            {isOrphanMode
                                ? 'Немає трейдів без портфеля. Все в порядку! 🎉'
                                : isInactiveMode
                                    ? 'Усі трейди прив\'язані до активних портфелів! 🎉'
                                    : 'Немає угод для відображення'
                            }
                        </p>
                    </CardContent>
                </Card>
            )}

            {/* Trade View Modal */}
            <TradeViewModal
                isOpen={isViewModalOpen}
                onClose={() => {
                    setIsViewModalOpen(false);
                    setSelectedTrade(null);
                }}
                onSuccess={fetchData}
                trade={selectedTrade}
            />
        </div>
    );
};

export default Journal;
