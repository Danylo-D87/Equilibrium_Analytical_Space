import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { useDisplayMode } from '../../context/DisplayModeContext';
import { formatDisplayValue } from '../../utils/displayFormatters';

const TradesTable = ({ trades, loading, onTradeClick, metrics }) => {
    const { displayMode } = useDisplayMode();
    const initialBalance = metrics?.initial_balance || 10000;
    if (loading) {
        return (
            <div className="rounded-sm border border-border bg-surface p-12 text-center flex flex-col items-center justify-center min-h-[300px]">
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary mb-4"></div>
                <div className="text-text-secondary text-sm tracking-widest uppercase">Loading data...</div>
            </div>
        );
    }

    if (!trades || trades.length === 0) {
        return (
            <div className="rounded-sm border border-border bg-surface p-12 text-center min-h-[200px] flex items-center justify-center">
                <div className="text-text-muted text-sm tracking-widest uppercase">No trades recorded</div>
            </div>
        );
    }

    const getStatusColor = (status) => {
        switch (status) {
            case 'TP': return 'text-success-fg';
            case 'SL': return 'text-destructive-fg';
            case 'BE': return 'text-text-primary';
            case 'Active': return 'text-text-primary';
            default: return 'text-text-secondary';
        }
    };

    return (
        <div className="rounded-sm border border-border bg-surface overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-border bg-surface-highlight">
                            {['Date', 'Pair', 'Portfolio', 'Type', 'Style', 'Direction',
                                displayMode === 'percentage' ? 'Risk (%)' : 'Risk ($)',
                                'Status', 'RR Target', 'R Multiple',
                                displayMode === 'percentage' ? 'PnL (%)' : 'PnL ($)'].map((header, i) => (
                                    <th key={i} className={`px-6 py-4 text-xs font-bold text-text-muted uppercase tracking-widest ${i > 5 ? 'text-right' : 'text-left'}`}>
                                        {header}
                                    </th>
                                ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {trades.map((trade, idx) => {
                            const isProfitable = trade.profit_amount > 0;
                            const pnlColor = trade.profit_amount > 0 ? 'text-success-fg' : trade.profit_amount < 0 ? 'text-destructive-fg' : 'text-text-secondary';
                            // Use portfolio's initial_capital for percentage calculation, fallback to overall initial balance
                            const tradeBalance = trade.portfolio_initial_capital || initialBalance;

                            return (
                                <tr
                                    key={trade.id || idx}
                                    className="hover:bg-surface-hover transition-colors duration-200 group cursor-pointer"
                                    onClick={() => onTradeClick && onTradeClick(trade)}
                                >
                                    <td className="px-6 py-4 text-sm text-text-secondary font-mono">
                                        {new Date(trade.date || trade.trade_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                    </td>
                                    <td className="px-6 py-4 text-sm font-medium text-text-primary uppercase tracking-wide">
                                        {trade.pair}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-text-secondary">
                                        {trade.portfolio_name || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-text-secondary uppercase">
                                        {trade.type || trade.trade_type || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-text-secondary capitalize">
                                        {trade.style || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm">
                                        <span className={`px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider border rounded-sm ${trade.direction === 'Long' ? 'border-success/30 text-success-fg' : 'border-destructive/30 text-destructive-fg'}`}>
                                            {trade.direction}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-right text-text-secondary font-mono">
                                        {formatDisplayValue(Number(trade.risk_amount || 0), displayMode, tradeBalance)}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className={`flex items-center justify-end gap-2 text-xs font-bold uppercase tracking-wider ${getStatusColor(trade.status)}`}>
                                            {trade.status}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-right text-text-secondary font-mono">
                                        {trade.rr_ratio || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-right text-text-primary font-mono">
                                        {(trade.risk_amount ? (trade.profit_amount / trade.risk_amount).toFixed(2) : '0.00')}R
                                    </td>
                                    <td className={`px-6 py-4 text-sm text-right font-mono font-medium ${pnlColor}`}>
                                        {displayMode === 'percentage'
                                            ? formatDisplayValue(Number(trade.profit_amount || 0), displayMode, tradeBalance)
                                            : `${Number(trade.profit_amount || 0) > 0 ? '+' : ''}${Number(trade.profit_amount || 0).toFixed(2)}`
                                        }
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default TradesTable;
