/**
 * Estimate pH from measured voltage using two-point calibration.
 * calibration: {
 *   pH1: number, v1: number,
 *   pH2: number, v2: number,
 *   mode?: 'linear' | 'nernst' // optional, 'nernst' uses temperature-compensated Nernst slope if possible
 *   tempC?: number // optional temperature in °C for Nernst slope
 * }
 *
 * fallback: if calibration not provided or invalid, maps 0..vRef -> 0..14 linearly (vRef default 3.3V).
 *
 * Returns pH clamped to [0,14] or null on invalid input.
 */
function estimatePH({ voltage, calibration = null, vRef = 3.3 }) {
	// validate
	if (typeof voltage !== 'number' || Number.isNaN(voltage)) return null;

	// clamp raw voltage into plausible sensor range to avoid extreme extrapolation
	if (voltage < 0) voltage = 0;
	// allow voltage slightly above vRef in case of sensors with gain
	if (voltage > vRef * 1.2) voltage = vRef * 1.2;

	// Helper: compute Nernst slope in mV per pH for a temperature in °C
	function nernstSlope_mV(tempC = 25) {
		const R = 8.31446261815324; // J/(mol·K)
		const F = 96485.33212; // C/mol
		const T = tempC + 273.15;
		// slope (V/pH) = (2.303 * R * T) / F ; convert to mV
		return (2.303 * R * T / F) * 1000;
	}

	// Use two-point calibration if valid
	if (calibration && typeof calibration === 'object') {
		const { pH1, v1, pH2, v2, mode = 'linear', tempC } = calibration;
		const okPoints =
			typeof pH1 === 'number' && typeof v1 === 'number' &&
			typeof pH2 === 'number' && typeof v2 === 'number' &&
			!Number.isNaN(pH1) && !Number.isNaN(v1) && !Number.isNaN(pH2) && !Number.isNaN(v2) &&
			Math.abs(v2 - v1) > 1e-9;

		if (okPoints) {
			// linear mapping from voltage -> pH
			const slope = (pH2 - pH1) / (v2 - v1);
			const intercept = pH1 - slope * v1;
			let ph = slope * voltage + intercept;

			// Optionally, if user requested Nernst mode and provided temp, adjust small corrections (best used when calibration points come from electrode potentials)
			if (mode === 'nernst' && typeof tempC === 'number') {
				// Compute theoretical slope (mV/pH) and compare to calibration slope (converted to pH per mV)
				// We only apply a mild temperature-informed correction to avoid large unexpected shifts.
				const slope_mV = nernstSlope_mV(tempC); // mV/pH
				// If calibration voltages are in volts, convert to mV
				const calibSlope_pH_per_mV = (pH2 - pH1) / ((v2 - v1) * 1000);
				const targetSlope_pH_per_mV = 1 / slope_mV;
				// blend between pure linear calibration and Nernst-based slope
				const blend = 0.25; // 25% nernst influence by default
				const mixedSlope_pH_per_mV = calibSlope_pH_per_mV * (1 - blend) + targetSlope_pH_per_mV * blend;
				// reconstruct pH using mixed slope and an intercept consistent with pH1/v1
				const mixedSlope = mixedSlope_pH_per_mV * 1000; // back to pH per volt
				const mixedIntercept = pH1 - mixedSlope * v1;
				ph = mixedSlope * voltage + mixedIntercept;
			}

			// clamp and return
			if (Number.isFinite(ph)) {
				if (ph < 0) ph = 0;
				if (ph > 14) ph = 14;
				return Number(ph.toFixed(3));
			}
			return null;
		}
	}

	// Fallback: simple linear mapping 0..vRef -> 0..14 (safe default)
	const phFallback = (voltage / vRef) * 14;
	const phClamped = Math.min(14, Math.max(0, phFallback));
	return Number(phClamped.toFixed(3));
}

module.exports = {
	estimatePH,
};