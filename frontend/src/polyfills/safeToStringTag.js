// Prevent crashes when libraries try to assign to non-writable Symbol.toStringTag.
(function () {
  if (typeof Symbol !== 'function' || !Symbol.toStringTag) return;
  if (typeof DataView !== 'function' || !DataView.prototype) return;

  try {
    var proto = DataView.prototype;
    var desc = Object.getOwnPropertyDescriptor(proto, Symbol.toStringTag);
    if (!desc) return;
    if (desc.writable || desc.set) return;

    if (desc.configurable) {
      Object.defineProperty(proto, Symbol.toStringTag, {
        value: desc.value || 'DataView',
        writable: true,
        configurable: true,
      });
    }
  } catch (e) {
    // Ignore if environment forbids patching built-ins.
  }
})();
