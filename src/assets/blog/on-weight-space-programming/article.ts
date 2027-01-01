import "#/src/blog/on-weight-space-programming/neurons/neuron.client.ts";
import "#/src/blog/on-weight-space-programming/neurons/two-neurons.client.ts";
import "#/src/blog/on-weight-space-programming/neurons/approximation.client.ts";
import "#/src/blog/on-weight-space-programming/neurons/routing.client.ts";
import "#/src/blog/on-weight-space-programming/neurons/pulse.client.ts";
import "#/src/blog/on-weight-space-programming/neurons/selector.client.ts";
import { whenNear } from "#/src/blog/on-weight-space-programming/shared/nearby.ts";

// Watch every demo so a link straight to the last one works too.
whenNear(document.querySelectorAll(".wsp-breakout"), "1800px", () =>
  import("#/src/blog/on-weight-space-programming/demos.ts"),
);
