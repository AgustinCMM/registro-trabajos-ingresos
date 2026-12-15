// Convierte una duración en minutos a un texto legible sin horas decimales.
export function formatMinutesAsHoursAndMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

// Normaliza métricas horarias decimales y las muestra en horas y minutos.
export function formatHoursAsHoursAndMinutes(hours: number): string {
  return formatMinutesAsHoursAndMinutes(hours * 60);
}
