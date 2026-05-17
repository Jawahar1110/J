const axios = require("axios");

/**
 * Weather: OpenWeatherMap if WEATHER_API_KEY set, otherwise deterministic mock.
 */
async function fetchWeatherSnapshot(city) {
  const key = process.env.WEATHER_API_KEY;
  if (key) {
    try {
      const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${key}&units=metric`;
      const { data } = await axios.get(url, { timeout: 8000 });
      const sample = data.list && data.list[0];
      const rainProb =
        sample && sample.pop != null ? Math.round(sample.pop * 100) : Math.round(Math.random() * 40);
      const temp =
        sample && sample.main ? sample.main.temp : (data.city && data.city.temp) || 29;
      return {
        description: sample && sample.weather && sample.weather[0] ? sample.weather[0].description : "",
        rainProbabilityPct: rainProb,
        tempC: temp,
        fetchedAt: new Date(),
        source: "openweathermap",
      };
    } catch {
      /* fallthrough mock */
    }
  }
  if (process.env.DISABLE_SIMULATOR === "true") {
    return {
      description: "N/A",
      rainProbabilityPct: 0,
      tempC: 0,
      fetchedAt: new Date(),
      source: "N/A",
    };
  }
  const hour = new Date().getUTCHours();
  const pseudo = Math.sin(hour / 24) * 30 + 50;
  return {
    description: "Partly cloudy",
    rainProbabilityPct: Math.max(5, Math.min(85, Math.round(pseudo))),
    tempC: 26 + Math.sin(hour / 12) * 4,
    fetchedAt: new Date(),
    source: "mock",
  };
}

module.exports = { fetchWeatherSnapshot };
