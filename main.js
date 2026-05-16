const { Plugin, PluginSettingTab, Setting } = require("obsidian");

const DEFAULT_SETTINGS = {
  autoplay: true,
  loop: true,
  muted: true,
  playsInline: true,
  controls: true,
  restartOnRender: false,
};

module.exports = class VaultVideoAutoplayPlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.addSettingTab(new VaultVideoAutoplaySettingTab(this.app, this));

    this.registerMarkdownPostProcessor((element) => {
      this.applyVideoSettings(element);
    });

    this.registerDomEvent(document, "loadedmetadata", (event) => {
      const video = event.target;
      if (video instanceof HTMLVideoElement) {
        this.prepareVideo(video);
      }
    }, true);

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement) {
            this.applyVideoSettings(node);
          }
        }
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.register(() => this.observer.disconnect());
  }

  applyVideoSettings(root) {
    if (!(root instanceof HTMLElement)) return;

    if (root instanceof HTMLVideoElement) {
      this.prepareVideo(root);
      return;
    }

    root.querySelectorAll("video").forEach((video) => {
      this.prepareVideo(video);
    });
  }

  prepareVideo(video) {
    if (!(video instanceof HTMLVideoElement)) return;

    video.classList.add("vault-video-autoplay");
    video.loop = Boolean(this.settings.loop);
    video.muted = Boolean(this.settings.muted);
    video.autoplay = Boolean(this.settings.autoplay);
    video.playsInline = Boolean(this.settings.playsInline);
    video.controls = Boolean(this.settings.controls);

    if (this.settings.restartOnRender && video.dataset.vaultVideoAutoplayPrepared !== "true") {
      video.currentTime = 0;
    }
    video.dataset.vaultVideoAutoplayPrepared = "true";

    if (this.settings.autoplay) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Obsidian/Electron may still block autoplay in some contexts; controls remain available.
        });
      }
    }
  }

  async saveSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, this.settings);
    await this.saveData(this.settings);
    this.applyVideoSettings(document.body);
  }
};

class VaultVideoAutoplaySettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Vault Video Autoplay" });

    this.addToggle("Autoplay", "Attempt to play rendered videos automatically.", "autoplay");
    this.addToggle("Loop", "Loop rendered videos.", "loop");
    this.addToggle("Muted", "Mute rendered videos. Most autoplay requires this.", "muted");
    this.addToggle("Plays inline", "Set playsInline on videos.", "playsInline");
    this.addToggle("Controls", "Show video controls.", "controls");
    this.addToggle("Restart on render", "Reset a video to the beginning the first time this plugin prepares it.", "restartOnRender");
  }

  addToggle(name, desc, key) {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(desc)
      .addToggle((toggle) => toggle
        .setValue(Boolean(this.plugin.settings[key]))
        .onChange(async (value) => {
          this.plugin.settings[key] = value;
          await this.plugin.saveSettings();
        }));
  }
}
