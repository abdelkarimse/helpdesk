// Progressive enhancements only - the page must stay usable with JS disabled.
(function () {
  "use strict";

  // Focus the first empty visible field so the form is keyboard-ready.
  document.addEventListener("DOMContentLoaded", function () {
    var field = document.querySelector(
      "#username:not([readonly]), #password, input[type='email']:not([readonly])"
    );
    if (field && !field.value) {
      field.focus();
    }
  });

  // Accessible show/hide toggle for every password input.
  document.addEventListener("DOMContentLoaded", function () {
    var inputs = document.querySelectorAll("input[type='password']");
    Array.prototype.forEach.call(inputs, function (input) {
      if (input.parentNode.querySelector(".bc-reveal")) return;

      var wrapper = document.createElement("div");
      wrapper.className = "bc-password-wrapper";
      input.parentNode.insertBefore(wrapper, input);
      wrapper.appendChild(input);

      var button = document.createElement("button");
      button.type = "button";
      button.className = "bc-reveal";
      button.textContent = "Afficher";
      button.setAttribute("aria-label", "Afficher le mot de passe");
      button.addEventListener("click", function () {
        var hidden = input.type === "password";
        input.type = hidden ? "text" : "password";
        button.textContent = hidden ? "Masquer" : "Afficher";
        button.setAttribute(
          "aria-label",
          (hidden ? "Masquer" : "Afficher") + " le mot de passe"
        );
      });
      wrapper.appendChild(button);
    });
  });
})();
