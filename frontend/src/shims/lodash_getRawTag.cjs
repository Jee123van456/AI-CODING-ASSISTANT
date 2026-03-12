var objectProto = Object.prototype;
var hasOwnProperty = objectProto.hasOwnProperty;
var nativeObjectToString = objectProto.toString;
var symToStringTag = typeof Symbol === 'function' ? Symbol.toStringTag : void 0;

function canAssignToStringTag(value) {
  if (!symToStringTag || value == null) return false;

  var desc = Object.getOwnPropertyDescriptor(value, symToStringTag);
  if (desc) {
    return !!desc.writable || !!desc.set;
  }

  var proto = Object.getPrototypeOf(value);
  while (proto) {
    var pdesc = Object.getOwnPropertyDescriptor(proto, symToStringTag);
    if (pdesc) {
      return !!pdesc.writable || !!pdesc.set;
    }
    proto = Object.getPrototypeOf(proto);
  }

  return true;
}

function getRawTag(value) {
  var isOwn = hasOwnProperty.call(value, symToStringTag);
  var tag = value[symToStringTag];
  var unmasked = false;

  if (canAssignToStringTag(value)) {
    try {
      value[symToStringTag] = void 0;
      unmasked = true;
    } catch (e) {
      // Some built-ins (e.g., DataView in strict mode) reject writes.
    }
  }

  var result = nativeObjectToString.call(value);

  if (unmasked) {
    if (isOwn) {
      try {
        value[symToStringTag] = tag;
      } catch (e) {
        // Ignore restore failure; result is already computed.
      }
    } else {
      try {
        delete value[symToStringTag];
      } catch (e) {
        // Ignore cleanup failure.
      }
    }
  }

  return result;
}

module.exports = getRawTag;
