export function focusWeek(
  today,
  activeDay,
  amount,
  describe,
  format,
  shortDate,
) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i - 6);
    return d;
  });
  const total = days.reduce((sum, d) => sum + amount(d), 0);
  const scale = 65 / Math.max(60, ...days.map(amount));
  const columns = days
    .map((d, i) => {
      const h = amount(d) * scale;
      const label =
        i === 6 ? "Hoy" : format(d, { weekday: "short" }).slice(0, 3);
      let edges = "";
      for (let y = 0; y < h - 4; y += 10)
        edges += '<path opacity=".68" d="M3 ' + (80 - y) + 'l19 9 19-9"/>';
      return `<button aria-label="${describe(d)}" aria-pressed="${i === activeDay}" data-action="bar" data-index="${i}">
  <svg aria-hidden="true" viewBox="0 0 44 94" stroke="currentColor" stroke-width="1" stroke-linejoin="round" fill="none">
  <path d="M3 80v-${h}l19 9v${h}Z" fill="currentColor" fill-opacity=".17"/>
  <path d="M22 89v-${h}l19 -9v${h}Z" fill="currentColor" fill-opacity=".05"/>
  ${edges}<path d="M3 ${80 - h}l19 -9 19 9-19 9Z" fill="currentColor" fill-opacity=".42"/></svg>
  <span>${label}</span></button>`;
    })
    .join("");
  return `<div class="stats"><div>Enfoque · 7 días</div><strong>${Math.floor(total / 60)} h ${total % 60} min</strong>
 <output>${shortDate(days[activeDay])} · ${amount(days[activeDay])} min</output></div><div class="towers">${columns}</div>`;
}
