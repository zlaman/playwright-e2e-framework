// One chapter of a course outline: its name and its lesson names, in order.
// The AI preview and the course editor both return a list of these, so tests can compare them.
export type Chapter = {
  name: string;
  lessons: string[];
};
