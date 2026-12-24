const HttpError = require('../utils/HttpError');

// Checks one part of the request against a Zod schema. The checked copy goes on
// req.valid, and routes only ever read from there. This also blocks NoSQL
// injection: { "email": { "$ne": null } } fails because it is not a string.
const validate = (schema, part = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const name = issue.path.join('.') || part;
      fields[name] ??= issue.message;
    }
    throw new HttpError(400, Object.values(fields)[0], fields);
  }
  req.valid = { ...req.valid, [part]: result.data };
  next();
};

module.exports = validate;
