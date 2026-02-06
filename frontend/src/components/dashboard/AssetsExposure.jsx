import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { TrendingUp, TrendingDown, Info } from 'lucide-react';
import { useDisplayMode } from '../../context/DisplayModeContext';
import { formatDisplayValue } from '../../utils/displayFormatters';
import MetricInfoModal from './MetricInfoModal';
import PairConcentrationChart from './PairConcentrationChart';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations } from '../../i18n/translations';

const AssetsExposure = ({ exposureData, loading, metrics }) => {
    const { displayMode } = useDisplayMode();
    const [showInfo, setShowInfo] = useState(false);
    const [showChart, setShowChart] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { language } = useUserSettings();

    const blockInfo = translations.blocks.assetsExposure[language] || translations.blocks.assetsExposure.en;

    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Assets Exposure</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-center h-48">
                        <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (!exposureData || exposureData.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Assets Exposure</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-center text-text-secondary text-sm py-8">
                        No exposure data available
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <>
            <Card
                className="relative overflow-hidden"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <CardHeader>
                    <CardTitle>Assets Exposure Analysis</CardTitle>
                    {/* Folded Corner - opens chart modal */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowChart(true);
                        }}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            setShowInfo(true);
                        }}
                        className="absolute top-0 right-0 transition-all duration-200 hover:scale-110"
                        style={{
                            width: 0,
                            height: 0,
                            borderStyle: 'solid',
                            borderWidth: '0 22px 22px 0',
                            borderColor: isHovered
                                ? 'transparent rgb(115 115 115 / 0.5) transparent transparent'
                                : 'transparent rgb(115 115 115 / 0.3) transparent transparent',
                            cursor: 'pointer'
                        }}
                    />
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Pair
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Long
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Short
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Long P&L
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Short P&L
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Total P&L
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Win Rate
                                    </th>
                                    <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-text-muted">
                                        Trades
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {exposureData.map((asset, idx) => {
                                    const totalPnlColor = asset.total_profit > 0
                                        ? 'text-success-fg'
                                        : asset.total_profit < 0
                                            ? 'text-destructive-fg'
                                            : 'text-text-secondary';

                                    return (
                                        <tr key={idx} className="hover:bg-surface-hover transition-colors">
                                            <td className="px-4 py-3 text-sm font-medium text-text-primary uppercase">
                                                {asset.pair}
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono">
                                                <div className="flex items-center justify-end gap-2">
                                                    <TrendingUp size={14} className="text-success-fg" />
                                                    <span className="text-text-secondary">{asset.long_count}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono">
                                                <div className="flex items-center justify-end gap-2">
                                                    <TrendingDown size={14} className="text-destructive-fg" />
                                                    <span className="text-text-secondary">{asset.short_count}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono">
                                                <span className={asset.long_profit > 0 ? 'text-success-fg' : asset.long_profit < 0 ? 'text-destructive-fg' : 'text-text-secondary'}>
                                                    {asset.long_profit > 0 ? '+' : ''}{displayMode === 'percentage' ? formatDisplayValue(asset.long_profit, displayMode, metrics?.initial_balance) : asset.long_profit.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono">
                                                <span className={asset.short_profit > 0 ? 'text-success-fg' : asset.short_profit < 0 ? 'text-destructive-fg' : 'text-text-secondary'}>
                                                    {asset.short_profit > 0 ? '+' : ''}{displayMode === 'percentage' ? formatDisplayValue(asset.short_profit, displayMode, metrics?.initial_balance) : asset.short_profit.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono font-medium">
                                                <span className={totalPnlColor}>
                                                    {asset.total_profit > 0 ? '+' : ''}{displayMode === 'percentage' ? formatDisplayValue(asset.total_profit, displayMode, metrics?.initial_balance) : asset.total_profit.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-text-secondary">
                                                {asset.win_rate.toFixed(1)}%
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-text-secondary">
                                                {asset.total_trades}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary stats */}
                    <div className="mt-6 pt-6 border-t border-border grid grid-cols-3 gap-4">
                        <div className="text-center">
                            <div className="text-xs uppercase tracking-widest text-text-muted mb-1">Total Pairs</div>
                            <div className="text-2xl font-mono font-medium text-text-primary">{exposureData.length}</div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs uppercase tracking-widest text-text-muted mb-1">Total Trades</div>
                            <div className="text-2xl font-mono font-medium text-text-primary">
                                {exposureData.reduce((sum, a) => sum + a.total_trades, 0)}
                            </div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs uppercase tracking-widest text-text-muted mb-1">Total P&L</div>
                            <div className={`text-2xl font-mono font-medium ${exposureData.reduce((sum, a) => sum + a.total_profit, 0) > 0 ? 'text-success-fg' : 'text-destructive-fg'
                                }`}>
                                {displayMode === 'percentage'
                                    ? formatDisplayValue(exposureData.reduce((sum, a) => sum + a.total_profit, 0), displayMode, metrics?.initial_balance)
                                    : `$${exposureData.reduce((sum, a) => sum + a.total_profit, 0).toFixed(2)}`
                                }
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Pair Concentration Chart Modal */}
            {showChart && (
                <MetricInfoModal
                    isOpen={showChart}
                    onClose={() => setShowChart(false)}
                    title={(translations.blocks.pairConcentration[language] || translations.blocks.pairConcentration.en).title}
                    description={(translations.blocks.pairConcentration[language] || translations.blocks.pairConcentration.en).description}
                    interpretation={(translations.blocks.pairConcentration[language] || translations.blocks.pairConcentration.en).interpretation}
                    formula={(translations.blocks.pairConcentration[language] || translations.blocks.pairConcentration.en).formula}
                >
                    <PairConcentrationChart exposureData={exposureData} loading={loading} />
                </MetricInfoModal>
            )}

            <MetricInfoModal
                isOpen={showInfo}
                onClose={() => setShowInfo(false)}
                {...blockInfo}
            />
        </>
    );
};

export default AssetsExposure;
