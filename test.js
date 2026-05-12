const crypto = require('crypto');
try {
  crypto.createHash('sha256').update(undefined).digest();
} catch (e) {
  console.log("Error:", e.message);
}
