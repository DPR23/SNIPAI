// An error that is safe to show to the user, with the status code to send.
class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

module.exports = HttpError;
