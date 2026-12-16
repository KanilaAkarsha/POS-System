export const validateStockAdjustment = (delta, currentStock) => {
  const quantity = Number(delta);
  const stock = Number(currentStock);
  if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || quantity === 0) {
    return { valid: false, message: "Stock adjustment must be a non-zero whole number." };
  }
  if (!Number.isFinite(stock) || stock < 0) {
    return { valid: false, message: "Current stock is invalid." };
  }
  if (quantity < 0 && Math.abs(quantity) > stock) {
    return { valid: false, message: "Stock cannot be reduced below zero." };
  }
  return { valid: true, quantity };
};