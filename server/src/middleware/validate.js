export function validate(schema, target = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const first = result.error.issues[0];
      const path = first?.path?.length ? `${first.path.join(".")}: ` : "";
      return res.status(400).json({
        error: `${path}${first?.message || "Validation failed"}`,
      });
    }
    req[target] = result.data;
    return next();
  };
}
