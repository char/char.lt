export function whenNear(
  elements: Iterable<Element>,
  rootMargin: string,
  load: () => void,
) {
  if (!("IntersectionObserver" in window)) return load();
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    },
    { rootMargin },
  );
  for (const element of elements) observer.observe(element);
}
