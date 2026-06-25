export function filterProducts(products, filters) {
  return products.filter((product) => {
    if (filters.category !== "全部" && product.category !== filters.category) {
      return false;
    }

    if (
      filters.contentFormat !== "全部" &&
      !product.contentFormats.includes(filters.contentFormat)
    ) {
      return false;
    }

    if (!matchesPriceRange(product.price, filters.priceRange)) {
      return false;
    }

    if (!matchesCommission(product.commissionRate, filters.commission)) {
      return false;
    }

    if (filters.styleTag !== "全部" && !product.styleTags.includes(filters.styleTag)) {
      return false;
    }

    return true;
  });
}

export function sortProducts(products, sortBy) {
  return [...products].sort((a, b) => {
    if (sortBy === "commission") {
      return b.commissionRate - a.commissionRate;
    }

    if (sortBy === "price-asc") {
      return a.price - b.price;
    }

    return b.heatScore - a.heatScore;
  });
}

function matchesPriceRange(price, priceRange) {
  if (priceRange === "0-50") {
    return price >= 0 && price <= 50;
  }

  if (priceRange === "50-100") {
    return price > 50 && price <= 100;
  }

  if (priceRange === "100-200") {
    return price > 100 && price <= 200;
  }

  if (priceRange === "200+") {
    return price > 200;
  }

  return true;
}

function matchesCommission(commissionRate, commission) {
  if (commission === "10%+") {
    return commissionRate >= 10;
  }

  if (commission === "20%+") {
    return commissionRate >= 20;
  }

  if (commission === "30%+") {
    return commissionRate >= 30;
  }

  return true;
}
