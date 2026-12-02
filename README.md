# Train Bumpers

A small, dependency-free browser game about catching a Berlin S-Bahn. Line up
with an open door and board before the train leaves. Miss, and Grandma waits
where she is for the next train.

## Run locally

Open `index.html` directly in a modern browser. No server, build step, or
external assets are required.

## Controls

- **Start** begins the game or resumes it after pausing.
- **Stop** pauses the game without losing progress.
- **Left / Right** move Grandma along the platform.
- **Freeze train! / Board now!** stops the approaching train or attempts to
  board it.
- **Restart** resets the score and starts a fresh game.

The game also supports touch controls on mobile screens.

## Deploy to GitHub Pages

1. Push the project files to a GitHub repository.
2. In the repository, open **Settings → Pages**.
3. Choose the deployment branch and repository root (or `/docs` if the files
   are placed in that directory), then save.

The page uses relative paths for its stylesheet and script, so it works from a
GitHub Pages project subpath as well as when opened locally.
