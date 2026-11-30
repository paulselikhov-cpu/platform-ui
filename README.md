# PlatformUi

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.1.4.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Android LAN test

The mobile build currently targets the development server at `192.168.0.105`.
Change `apiBaseUrl` and `webSocketUrl` in
`projects/babich-chat-ui/src/environments/environment.mobile.ts` if that address
changes. The phone and development machine must be on the same network.

```bash
npm run cap:add:android
npm run cap:sync:android:lan
npm run cap:open:android
```

`cap:add:android` is only needed once. In Android Studio, install the Android SDK,
enable USB debugging on the phone, connect it, then run the app using the debug
configuration. Cleartext HTTP is enabled only by the debug manifest.

This LAN setup is for development only. Before release, use a public HTTPS/WSS
backend and sync with the default secure `capacitor.config.ts`. The normal
standalone deployment continues to use same-origin `/api`, `/ws`, and `/static`.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
