/**
 * Utility functions for formatting display values based on display mode
 */

/**
 * Format a dollar value to percentage based on initial balance
 * @param {number} dollarValue - The value in dollars
 * @param {number} initialBalance - The initial balance
 * @returns {number} - The percentage value
 */
export const dollarToPercentage = (dollarValue, initialBalance) => {
    if (!initialBalance || initialBalance === 0) return 0;
    return (dollarValue / initialBalance) * 100;
};

/**
 * Format a value for display based on display mode
 * @param {number} value - The value to format (in dollars)
 * @param {string} displayMode - 'currency' or 'percentage'
 * @param {number} initialBalance - The initial balance for percentage calculation
 * @param {object} options - Formatting options
 * @returns {string} - The formatted value
 */
export const formatDisplayValue = (value, displayMode, initialBalance, options = {}) => {
    const {
        minimumFractionDigits = 2,
        maximumFractionDigits = 2,
        includeSymbol = true,
    } = options;

    if (displayMode === 'percentage') {
        const percentage = dollarToPercentage(value, initialBalance);
        return `${percentage.toFixed(maximumFractionDigits)}${includeSymbol ? '%' : ''}`;
    }

    // Currency mode
    const formatted = value.toLocaleString('en-US', {
        minimumFractionDigits,
        maximumFractionDigits,
    });
    return includeSymbol ? `$${formatted}` : formatted;
};

/**
 * Format a NAV value (balance) for display
 * @param {number} navValue - The NAV value in dollars
 * @param {string} displayMode - 'currency' or 'percentage'
 * @param {number} initialBalance - The initial balance
 * @returns {string} - The formatted NAV
 */
export const formatNAV = (navValue, displayMode, initialBalance) => {
    if (displayMode === 'percentage') {
        const percentage = ((navValue - initialBalance) / initialBalance) * 100;
        return `${percentage >= 0 ? '+' : ''}${percentage.toFixed(2)}%`;
    }
    return `$${navValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
