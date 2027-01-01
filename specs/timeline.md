# Timeline

The timeline works like in Cartooners. The user moves to a point in time and
starts an action for a character there. The action goes on until the user starts
another action for that character.

The speech bubbles on the timeline are in [Speech bubbles](bubbles.md), and the
talking and the expressions of the actors are in [Faces](faces.md).

- [x] User can move to any point on the timeline, by scrolling it or by stepping
      one frame at a time.
- [x] User can start an action for a character at the current point, such as
      walking somewhere, waving or jumping.
- [x] An action goes on until the next action of the same character.
- [x] User can make a character walk to a point, or along a path through several
      points. When it gets to the last point, it stands still until its next
      action. If the next action starts before it gets there, it stops walking
      at that time.
- [ ] User can make a character walk in a direction. It walks until its next
      action. If it walks past the edge of the background, it stops when it is a
      bit outside the edge, so that the camera can't see it.
- [x] A character can walk in any direction on the ground layer, also toward the
      camera and away from it.
- [x] User can pick the clip of a walk, such as a walk or a run, and set the
      speed of the walk to any number from 0.01 to 1000. The clip plays faster
      or slower to match the speed, so the feet don't slide on the ground.
- [x] If the user changes the speed of a walk, only the walk gets faster or
      slower. The other actions stay where they are on the timeline.
- [x] When the user selects a walk, the stage shows a box around the actor and a
      box at each point, with a line from the actor through the points. The user
      moves a point by dragging its box.
- [x] Selecting a walk doesn't start adding points. A tap on the stage selects
      an actor or a bubble as usual, and a tap on an empty place clears the
      selection.
- [x] User adds a point to the end of the path with a plus button in the toolbar
      of the walk. The button starts adding, and the next tap on the stage adds
      the point and stops adding. The button again or the Esc key stops adding
      without a new point. A new walk starts with adding on, because it has no
      points yet.
- [x] While the user adds a point, the new part of the path follows the mouse
      and is less prominent than the rest of the path. On a touch screen, it
      follows the finger on the stage, and lifting the finger adds the point.
- [x] A see-through preview of the actor shows at the end of the new part of the
      path. It has the size, the direction and the pose that the actor has when
      it gets there, in the middle of a step if the walk is there then.
- [x] User can select a point of a walk by tapping it. The preview of the actor
      then shows at that point, also while the user drags the point.
- [x] If the next action starts before the actor gets to the point of the
      preview, the preview still shows at the point, and a small mark on the
      path shows where the actor stops.
- [x] User can remove the selected point with a button in the toolbar, or with
      the Delete or Backspace key. A walk keeps at least one point.
- [x] When the user drags a point close to the point before or after it on the
      path, or to the start of the walk, the stage highlights the other point.
      If the user lets go there, the points merge: the dragged point goes away
      and the other one stays in place. The drag and the merge are one step of
      undo. Only neighbors on the path merge, so that a path can come back to a
      place where it has been.
- [x] A new walk that has no points when the user leaves it goes away.
- [ ] User can add a sound at the current point.
- [x] The timeline scrolls in time and up and down through the rows. The mouse
      wheel scrolls the rows, and Shift with the wheel or a sideways swipe on a
      trackpad scrolls in time. On a touch screen, a finger scrolls both ways.
- [x] User can zoom the timeline with Ctrl or Cmd and the mouse wheel, with a
      pinch on a trackpad or with two fingers on a touch screen. The zoom keeps
      the time under the pointer or the fingers in place.
- [x] User can zoom the timeline in steps with the zoom buttons, which keep the
      playhead in place, and show the whole scene again with one button.
- [x] User can zoom in so far that each frame shows on the timeline. The ruler
      shows shorter steps of time, down to a tenth of a second, as the user
      zooms in.
- [x] User can make the timeline taller or shorter by dragging a grip on its top
      edge. The stage gets the rest of the height. The timeline can grow until
      the stage is too small to render. The editor remembers the height.
- [x] User can hide the timeline. Then a time bar floats over the bottom of the
      stage, as wide as the stage, and doesn't cover the properties pane. The
      time bar spans the whole scene. It has only a knob at the playhead, which
      the user drags to move in time, and a button that opens the timeline
      again. The button is easy to see. The editor remembers whether the
      timeline is open.
- [x] The names of the rows and the ruler stay in sight when the timeline
      scrolls.
- [x] The lanes of an actor, such as the face lane and the bubble lane, show
      right below the row of the actor. Each has a name, which is indented a bit
      from the name of the actor.
- [x] User can collapse an actor with a chevron before its name, which hides its
      lanes, and open it again the same way. The row of the actor stays in sight
      with its actions. An actor without lanes has no chevron.
- [x] User can collapse all actors or open them all with one button, for example
      to then open only the actors to work on.
- [x] If the user selects or adds something in a lane of a collapsed actor, such
      as a bubble on the stage, the actor opens.
- [x] The collapsed actors stay collapsed while the cartoon is open in the
      editor, also when the user goes to another scene and back. The cartoon
      doesn't save them, and collapsing isn't a step of undo.
- [x] The timeline goes on past the end of the scene, and shows where the scene
      ends. User can move to a point after the end and start an action there.
- [x] The playhead has a knob on the ruler that the user can drag.
- [x] Each row of the timeline has a time mark where each action starts and
      ends. A tap on a time mark moves the playhead to that frame.
- [x] User can drag an action on the timeline to move it. Its start and its end
      move together, so the action stays as long, and the action before it gets
      longer or shorter. If it is the last action, the scene gets longer when
      needed. The actions keep their order.
- [x] User can drag the time mark at the start of an action to move only the
      start. The action before it gets longer or shorter.
- [x] Each action on the timeline has a strip that fills up as its clip plays. A
      looping clip fills up once for each loop, so the user sees where each loop
      starts. A walk fills up once over its whole path, and the strip is empty
      after the actor gets to the last point.
- [x] An action has a smaller time mark where its clip starts a new loop, and a
      walk has one where it gets to its last point. When the user drags the end
      of an action, or the end of the scene, the end snaps to these marks.
- [x] A scene ends a few seconds after its last action, unless the user sets its
      length. User sets the length by dragging the time mark at the end of the
      scene. The scene can't end before its last action starts, so that every
      action shows on the timeline.
- [x] While the cartoon plays, the timeline scrolls to keep the playhead in
      sight.
- [x] User can play the cartoon from the current point and stop it to add the
      next action.
- [x] On a keyboard, the space bar plays and stops the cartoon anywhere in the
      editor. The left and right arrow keys step one frame back and forward, and
      the up and down arrow keys go to the start and the end of the scene. The
      keys do this except while the user types a text.
- [x] User can change or remove an action.
- [x] User can start the clip of an action from any point of the clip, such as a
      walk that starts in the middle of a step. The timeline shows the first
      loop of the clip as shorter.
- [x] The speed of an action defaults to 1. The speed is between 0.01 and 1000.
      A walk at speed zero would never get anywhere, and at the top speed a walk
      crosses the frame in less than one frame of the video.

## Picking an action

- [x] User picks an action from a menu that opens from one button in the toolbar
      of the actor. Each action in the menu has an icon and a title, and the
      actions are in groups with titles: moving, body, hands and face.
- [x] The button shows the icon and the title of what the body of the actor does
      at the current time. The menu marks what its hands do then.
- [x] The menu has every action that the actor can do, including picking up a
      prop, giving it and putting it down. An action that needs something first,
      such as giving without a prop in the hand, is dimmed and tells what it
      needs.
- [x] If an action needs a target, such as a prop to pick up, the toolbar tells
      the user to tap the target on the stage.
- [x] Talking and the expressions are in the menu, and they also keep their own
      buttons in the toolbar, because they are used often.
- [x] The menu has one wave for each character. For a character that can wave
      during another action, it is the arm action.
- [x] The menu works with a finger on an iPad and with the keyboard, and it
      scrolls if it doesn't fit on the screen.

## Arms, props and views

What the characters can do is in [Characters](characters.md). These requirements
apply only to the new characters that it describes.

- [x] User can give an actor an action for its arms, such as waving, apart from
      the action of its body. The arm action has its own start and end, so the
      actor can start to wave in the middle of a walk.
- [x] User can make an actor pick up a prop of the scene, carry it and put it
      down. The prop stays in the hand through the other actions of the actor,
      and stays where the actor puts it down.
- [x] User can make an actor give a prop to another actor.
- [x] User can make an actor point at another actor, a prop or any place on the
      ground layer, also while it walks or sits. If the target moves, the arm
      follows it. User can change the target of a pointing.
- [x] User can make an actor raise a hand, put a hand on its hip, or hold its
      chin to think, also while it walks or sits. A raised hand that holds a
      prop raises the prop. The other two need a hand that holds nothing.
- [ ] User can make an actor use a prop, such as sitting on a chair or drinking
      from a cup.
- [ ] User can turn an actor to face the camera or to the side at any point on
      the timeline.

## Changes in the middle of a scene

- [ ] User can change a setting of an actor at a point in the middle of a scene,
      such as its size or its place, so that the actor grows or jumps there at
      once.
- [ ] Each change has a time mark on the row of its actor, so that the user can
      find it later.
- [ ] When the user selects an actor, the [properties pane](properties.md) lists
      its changes.

## Open questions

- What is the term for a change in the middle of a scene? "Override" is taken
  for a setting that an actor sets for one scene.
- How does the user make a change in the middle of a scene? One idea: a button
  turns on a mode where every edit of an actor makes a change at the current
  time, instead of changing where and how the actor starts.
- Can a change in the middle of a scene be animated, such as an actor growing
  over a second? The first version changes at once.
- What happens to the later actions when the user changes an earlier one?
