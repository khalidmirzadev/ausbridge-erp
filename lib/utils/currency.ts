/**
 * Utility for standardizing monetary formats across the ERP UI layer.
 * Formats numbers into PKR (Pakistani Rupees) using the en-PK locale and 'Rs' symbol.
 */
export const formatCurrency = (amount: number): string => {
  const numericValue = typeof amount === 'number' ? amount : 0;
  
  // Using en-PK formatting to ensure correct regional digit grouping (e.g. lakhs/crores)
  const formattedNumber = new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numericValue);

  return `Rs ${formattedNumber}`;
}
