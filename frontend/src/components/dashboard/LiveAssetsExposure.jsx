import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import { useDisplayMode } from '../../context/DisplayModeContext';
import { formatDisplayValue } from '../../utils/displayFormatters';

const LiveAssetsExposure = ({ trades, loading, metrics }) => {
    const { displayMode } = useDisplayMode();
    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Live Assets Exposure</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-center h-48">
                        <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Фільтруємо тільки активні угоди
    const activeTrades = trades?.filter(trade => trade.status === 'Active') || [];

    if (activeTrades.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Live Assets Exposure</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-center text-text-secondary text-sm py-8">
                        No active positions
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Групуємо по парах і рахуємо експозицію
    const exposureByPair = {};

    activeTrades.forEach(trade => {
        const pair = trade.pair;
        if (!exposureByPair[pair]) {
            exposureByPair[pair] = {
                pair: pair,
                longExposure: 0,
                shortExposure: 0,
                longCount: 0,
                shortCount: 0,
                totalRisk: 0
            };
        }

        const risk = Number(trade.risk_amount || 0);
        exposureByPair[pair].totalRisk += risk;

        if (trade.direction === 'Long') {
            exposureByPair[pair].longExposure += risk;
            exposureByPair[pair].longCount += 1;
        } else if (trade.direction === 'Short') {
            exposureByPair[pair].shortExposure += risk;
            exposureByPair[pair].shortCount += 1;
        }
    });

    const exposureData = Object.values(exposureByPair).sort((a, b) => b.totalRisk - a.totalRisk);

    // Загальна експозиція
    const totalLongExposure = exposureData.reduce((sum, item) => sum + item.longExposure, 0);
    const totalShortExposure = exposureData.reduce((sum, item) => sum + item.shortExposure, 0);
    const totalExposure = totalLongExposure + totalShortExposure;
    const netExposure = totalLongExposure - totalShortExposure;

    return (
        <Card>
            <CardHeader>
                <CardTitle>Live Assets Exposure</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-4 gap-4">
                    <div className="bg-surface-highlight border border-border rounded-sm p-4">
                        <div className="text-xs font-bold text-text-muted uppercase tracking-widest mb-2">
                            Total Exposure
                        </div>
                        <div className="text-lg font-bold text-text-primary font-mono">
                            {displayMode === 'percentage'
                                ? formatDisplayValue(totalExposure, displayMode, metrics?.initial_balance)
                                : `$${totalExposure.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            }
                        </div>
                    </div>

                    <div className="bg-surface-highlight border border-success/30 rounded-sm p-4">
                        <div className="text-xs font-bold text-text-muted uppercase tracking-widest mb-2 flex items-center gap-1">
                            <TrendingUp size={12} />
                            Long Exposure
                        </div>
                        <div className="text-lg font-bold text-success-fg font-mono">
                            {displayMode === 'percentage'
                                ? formatDisplayValue(totalLongExposure, displayMode, metrics?.initial_balance)
                                : `$${totalLongExposure.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            }
                        </div>
                    </div>

                    <div className="bg-surface-highlight border border-destructive/30 rounded-sm p-4">
                        <div className="text-xs font-bold text-text-muted uppercase tracking-widest mb-2 flex items-center gap-1">
                            <TrendingDown size={12} />
                            Short Exposure
                        </div>
                        <div className="text-lg font-bold text-destructive-fg font-mono">
                            {displayMode === 'percentage'
                                ? formatDisplayValue(totalShortExposure, displayMode, metrics?.initial_balance)
                                : `$${totalShortExposure.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            }
                        </div>
                    </div>

                    <div className={`bg-surface-highlight border rounded-sm p-4 ${netExposure > 0 ? 'border-success/30' : netExposure < 0 ? 'border-destructive/30' : 'border-border'}`}>
                        <div className="text-xs font-bold text-text-muted uppercase tracking-widest mb-2 flex items-center gap-1">
                            <AlertCircle size={12} />
                            Net Exposure
                        </div>
                        <div className={`text-lg font-bold font-mono ${netExposure > 0 ? 'text-success-fg' : netExposure < 0 ? 'text-destructive-fg' : 'text-text-primary'}`}>
                            {displayMode === 'percentage'
                                ? (netExposure > 0 ? '+' : '') + formatDisplayValue(netExposure, displayMode, metrics?.initial_balance)
                                : `${netExposure > 0 ? '+' : ''}$${netExposure.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            }
                        </div>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-border">
                                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Pair
                                </th>
                                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Long Exposure
                                </th>
                                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Short Exposure
                                </th>
                                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Net Exposure
                                </th>
                                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Total Risk
                                </th>
                                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                    Positions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {exposureData.map((asset, idx) => {
                                const netExp = asset.longExposure - asset.shortExposure;
                                const netColor = netExp > 0 ? 'text-success-fg' : netExp < 0 ? 'text-destructive-fg' : 'text-text-secondary';

                                return (
                                    <tr key={idx} className="hover:bg-surface-hover transition-colors">
                                        <td className="px-4 py-3 text-sm font-medium text-text-primary uppercase">
                                            {asset.pair}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right font-mono text-success-fg">
                                            {asset.longExposure > 0 ? (
                                                displayMode === 'percentage'
                                                    ? formatDisplayValue(asset.longExposure, displayMode, metrics?.initial_balance)
                                                    : `$${asset.longExposure.toFixed(2)}`
                                            ) : '-'}
                                            {asset.longCount > 0 && (
                                                <span className="text-xs text-text-muted ml-2">({asset.longCount})</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right font-mono text-destructive-fg">
                                            {asset.shortExposure > 0 ? (
                                                displayMode === 'percentage'
                                                    ? formatDisplayValue(asset.shortExposure, displayMode, metrics?.initial_balance)
                                                    : `$${asset.shortExposure.toFixed(2)}`
                                            ) : '-'}
                                            {asset.shortCount > 0 && (
                                                <span className="text-xs text-text-muted ml-2">({asset.shortCount})</span>
                                            )}
                                        </td>
                                        <td className={`px-4 py-3 text-sm text-right font-mono font-medium ${netColor}`}>
                                            {displayMode === 'percentage'
                                                ? (netExp > 0 ? '+' : '') + formatDisplayValue(netExp, displayMode, metrics?.initial_balance)
                                                : `${netExp > 0 ? '+' : ''}$${netExp.toFixed(2)}`
                                            }
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right font-mono text-text-primary">
                                            {displayMode === 'percentage'
                                                ? formatDisplayValue(asset.totalRisk, displayMode, metrics?.initial_balance)
                                                : `$${asset.totalRisk.toFixed(2)}`
                                            }
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right text-text-secondary">
                                            {asset.longCount + asset.shortCount}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </CardContent>
        </Card>
    );
};

export default LiveAssetsExposure;
