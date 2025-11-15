const timeStringToMinutes = (timeStr) => {
  if (!timeStr) {
    return 0;
  }

  const [hoursPart = "0", minutesPart = "0"] = timeStr.split(":");
  const hours = Number(hoursPart);
  const minutes = Number(minutesPart);

  return hours * 60 + minutes;
};

const minutesToTimeString = (totalMinutes) => {
  const normalized = Math.max(0, Number(totalMinutes) || 0);
  const hours = Math.floor(normalized / 60) % 24;
  const minutes = normalized % 60;

  const formattedHours = String(hours).padStart(2, "0");
  const formattedMinutes = String(minutes).padStart(2, "0");

  return `${formattedHours}:${formattedMinutes}`;
};

const generateSlots = ({ startTime, endTime, slotDurationMinutes }) => {
  const slots = [];
  const duration = Number(slotDurationMinutes) || 0;

  if (duration <= 0) {
    return slots;
  }

  const startMinutes = timeStringToMinutes(startTime);
  const endMinutes = timeStringToMinutes(endTime);

  for (
    let currentStart = startMinutes;
    currentStart + duration <= endMinutes;
    currentStart += duration
  ) {
    const currentEnd = currentStart + duration;
    slots.push({
      startTime: minutesToTimeString(currentStart),
      endTime: minutesToTimeString(currentEnd),
    });
  }

  return slots;
};

module.exports = {
  timeStringToMinutes,
  minutesToTimeString,
  generateSlots,
};
