/**
 * Country / tab parsing and validation shared by the enquiry routes.
 *
 * The website has two tabs: India (Pune) and Dubai. Both are validated here
 * so the email service can route to the correct country-specific recipient.
 */

const MARKETS = ["Pune", "Dubai"];
const COUNTRIES = ["India", "Dubai"];

/**
 * Validates the country/tab values of a submission payload.
 * Returns { market, country } (derived when only one is provided) or
 * { error } with a user-facing message when the values are invalid.
 */
function parseCountryTab(body) {
  const rawMarket = body ? body.market : undefined;
  const rawCountry = body ? body.country : undefined;

  const present = (v) =>
    v !== undefined && v !== null && String(v).trim() !== "";

  const hasMarket = present(rawMarket);
  const hasCountry = present(rawCountry);

  if (hasMarket && !MARKETS.includes(String(rawMarket).trim())) {
    return { error: "Invalid country tab. Expected 'Pune' or 'Dubai'." };
  }
  if (hasCountry && !COUNTRIES.includes(String(rawCountry).trim())) {
    return { error: "Invalid country. Expected 'India' or 'Dubai'." };
  }

  const market = hasMarket ? String(rawMarket).trim() : undefined;
  const country = hasCountry ? String(rawCountry).trim() : undefined;

  const countryFromMarket =
    market === "Pune" ? "India" : market === "Dubai" ? "Dubai" : undefined;
  const marketFromCountry =
    country === "India" ? "Pune" : country === "Dubai" ? "Dubai" : undefined;

  if (market && country && countryFromMarket !== country) {
    return { error: "Country and selected tab do not match." };
  }

  return {
    market: market || marketFromCountry,
    country: country || countryFromMarket,
  };
}

module.exports = { parseCountryTab, MARKETS, COUNTRIES };
