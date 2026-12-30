// A saved cartoon of version 2 that uses every optional field and every value
// of each list of choices. It is frozen, because saved cartoons of version 2
// exist, so the next version gets a file of its own. The type check catches a
// key that the model doesn't have, such as an old name of a renamed field,
// which the schema would keep as unknown.
import type { CartoonContent } from '@toonhouse/model';

export const v2 = {
  version: 2,
  cast: [
    {
      id: '0a1b2c3d-1e2f-4a3b-8c4d-5e6f7a8b9c01',
      name: 'Ville',
      asset: {
        kind: 'character',
        id: 'sunny/blond-boy',
      },
      settings: {
        scale: 1.2,
        colors: {
          hair: 'black',
          shirt: 'red',
        },
      },
    },
    {
      id: '1b2c3d4e-2f3a-4b4c-9d5e-6f7a8b9c0d12',
      name: 'Big oak',
      asset: {
        kind: 'prop',
        id: 'sunny/oak',
      },
      settings: {},
    },
  ],
  scenes: [
    {
      id: '6f1c2b9e-1d4a-4c1e-9a51-0d1f6c2a7b10',
      background: 'sunny/meadow',
      actors: [
        {
          id: 'e3f4a5b6-5e4f-4a3b-9d6a-8f2b4c5d6e74',
          asset: {
            kind: 'character',
            id: 'sunny/blond-boy',
          },
          cast: '0a1b2c3d-1e2f-4a3b-8c4d-5e6f7a8b9c01',
          at: {
            x: 420.5,
            y: 910,
          },
          facing: 1,
          overrides: {
            scale: 1.4,
            colors: {
              shirt: 'blue',
            },
          },
          actions: [
            {
              id: 'f4a5b6c7-6f5a-4b4c-8e7b-9a3c5d6e7f85',
              t: 0,
              type: 'clip',
              clip: 'idle',
            },
            {
              id: 'a5b6c7d8-7a6b-4c5d-9f8c-0b4d6e7f8a96',
              t: 1.5,
              clip: 'walk',
              path: [
                {
                  x: 900,
                  y: 950.3,
                },
                {
                  x: 1300.2,
                  y: 880,
                },
              ],
              speed: 1.25,
            },
            {
              id: 'b6c7d8e9-8b7c-4d6e-8a9d-1c5e7f8a9ba7',
              t: 6.2,
              clip: 'wave',
              clipStart: 0.5,
            },
            {
              id: 'c7d8e9fa-9c8d-4e7f-9bae-2d6f8a9bacb8',
              t: 8,
              clip: 'idle',
            },
          ],
          talks: [
            {
              id: 'c7d8e9fa-9c8d-4e7f-9bae-2d6f8a9bacb8',
              t: 8,
              length: 6,
            },
          ],
          expressions: [
            {
              id: '0e1f2a3b-0000-4c5d-8e6f-7a8b9c0d1e2f',
              t: 0,
              kind: 'neutral',
            },
            {
              id: '0e1f2a3b-0001-4c5d-8e6f-7a8b9c0d1e2f',
              t: 1.5,
              kind: 'happy',
            },
            {
              id: '0e1f2a3b-0002-4c5d-8e6f-7a8b9c0d1e2f',
              t: 3,
              kind: 'sad',
              strength: 0.45,
            },
            {
              id: '0e1f2a3b-0003-4c5d-8e6f-7a8b9c0d1e2f',
              t: 4.5,
              kind: 'angry',
            },
            {
              id: '0e1f2a3b-0004-4c5d-8e6f-7a8b9c0d1e2f',
              t: 6,
              kind: 'surprised',
            },
            {
              id: '0e1f2a3b-0005-4c5d-8e6f-7a8b9c0d1e2f',
              t: 7.5,
              kind: 'scared',
            },
            {
              id: '0e1f2a3b-0006-4c5d-8e6f-7a8b9c0d1e2f',
              t: 9,
              kind: 'sleepy',
            },
          ],
        },
        {
          id: 'd8e9fa0b-ad9e-4f8a-8cbf-3e7a9bacbdc9',
          asset: {
            kind: 'character',
            id: 'sunny/hen',
          },
          at: {
            x: 1600,
            y: 960,
          },
          facing: -1,
          overrides: {
            scale: 0.7,
          },
          actions: [
            {
              id: 'e9fa0b1c-beaf-4a9b-9dc0-4f8bacbdceda',
              t: 0,
              clip: 'peck',
            },
            {
              id: 'fa0b1c2d-cfb0-4bac-8ed1-5a9cbdcedfeb',
              t: 3,
              clip: 'flap',
              speed: 0.5,
            },
          ],
        },
        {
          id: '9b1c2d3e-d0c1-4cbd-9fe2-6bad0cedf0fd',
          asset: {
            kind: 'character',
            id: 'fantasy/explorer',
          },
          at: {
            x: 700,
            y: 980,
          },
          facing: 1,
          actions: [
            {
              id: '1b0b1c2d-cfb0-4bac-8ed1-5a9cbdcedfea',
              t: 0,
              clip: 'sit',
              look: 'camera',
            },
            {
              id: '2b0b1c2d-cfb0-4bac-8ed1-5a9cbdcedfea',
              t: 3,
              clip: 'bow',
            },
            {
              id: '3b0b1c2d-cfb0-4bac-8ed1-5a9cbdcedfea',
              t: 6,
              clip: 'crouch',
            },
            {
              id: '4b0b1c2d-cfb0-4bac-8ed1-5a9cbdcedfea',
              t: 8,
              clip: 'dance',
            },
          ],
        },
        {
          id: '0b1c2d3e-d0c1-4cbd-9fe2-6bad0cedf0fc',
          asset: {
            kind: 'character',
            id: 'sunny/bunny',
          },
          at: {
            x: 200,
            y: 1000,
          },
          facing: 1,
          overrides: {
            scale: 0.5,
          },
          actions: [
            {
              id: '1c2d3e4f-e1d2-4dce-8af3-7cbe1dfe01ad',
              t: 0,
              clip: 'lookout',
            },
            {
              id: '2d3e4f5a-f2e3-4edf-9b04-8dcf2ef012be',
              t: 2,
              clip: 'hop',
              path: [
                {
                  x: 700,
                  y: 1020,
                },
              ],
            },
          ],
        },
        {
          id: '3e4f5a6b-a3f4-4fe0-8c15-9ed03f0123cf',
          asset: {
            kind: 'prop',
            id: 'sunny/oak',
          },
          at: {
            x: 1850,
            y: 820,
          },
          facing: 1,
          actions: [
            {
              id: '4f5a6b7c-b4a5-4af1-9d26-afe14a1234d0',
              t: 0,
              clip: 'rustle',
            },
          ],
        },
      ],
      bubbles: [
        {
          id: '5a6b7c8d-c5b6-4b02-8e37-b0f25b2345e1',
          t: 8,
          length: 3.5,
          text: 'Hello!\nNice day.',
          actorId: 'e3f4a5b6-5e4f-4a3b-9d6a-8f2b4c5d6e74',
          at: {
            x: 120,
            y: -520,
          },
          width: 360,
          shape: 'speech',
          tail: true,
          tailTip: {
            x: 20,
            y: -380,
          },
          font: 'comic-relief',
          fontSize: 40,
          color: '#1a1a1a',
          bold: true,
          italic: true,
          caps: true,
          align: 'left',
          lineSpacing: 1.4,
          fill: '#ffffff',
          border: 'solid',
          borderColor: '#1a1a1a',
          borderWidth: 3,
          pop: false,
        },
        {
          id: '6b7c8d9e-d6c7-4c13-9f48-c1036c3456f2',
          t: 3,
          text: 'Hmm…',
          actorId: 'd8e9fa0b-ad9e-4f8a-8cbf-3e7a9bacbdc9',
          at: {
            x: -80,
            y: -300,
          },
          width: 240,
          shape: 'thought',
          tail: true,
          font: 'bangers',
          fontSize: 36,
          color: '#333333',
          align: 'center',
          fill: '#f4f4f4',
          border: 'dashed',
          borderColor: '#333333',
          borderWidth: 2,
          pop: true,
          talk: false,
        },
        {
          id: '7c8d9eaf-e7d8-4d24-8a59-d2147d4567a3',
          t: 2.2,
          text: 'Hop!',
          at: {
            x: 600,
            y: 700,
          },
          width: 300,
          shape: 'shout',
          tail: false,
          font: 'chewy',
          fontSize: 56,
          color: '#aa1111',
          align: 'right',
          fill: '#ffee88',
          border: 'double',
          borderColor: '#aa1111',
          borderWidth: 4,
        },
        {
          id: '8d9eafb0-f8e9-4e35-9b6a-e3258e5678b4',
          t: 0,
          length: 2,
          text: 'Morning in the meadow',
          at: {
            x: 1024,
            y: 120,
          },
          width: 900,
          shape: 'caption',
          tail: false,
          font: 'indie-flower',
          fontSize: 48,
          color: '#222222',
          fill: '#fffbe8',
          border: 'wobbly',
          borderColor: '#222222',
          borderWidth: 2,
        },
        {
          id: '9eafb0c1-a9fa-4f46-8c7b-f4369f6789c5',
          t: 10,
          text: 'Free text',
          at: {
            x: 1500,
            y: 400,
          },
          width: 400,
          shape: 'speech',
          tail: true,
          tailTip: {
            x: 1450,
            y: 600,
          },
          font: 'shantell-sans',
          fontSize: 32,
          color: '#000000',
          fill: '#ffffff',
          border: 'none',
          borderColor: '#000000',
          borderWidth: 0,
        },
        {
          id: 'afb0c1d2-ba0b-4a57-9d8c-a547a0789ad6',
          t: 11,
          text: 'oooh',
          at: {
            x: 300,
            y: 300,
          },
          width: 200,
          shape: 'speech',
          tail: false,
          font: 'oooh-baby',
          fontSize: 30,
          color: '#000000',
          fill: '#ffffff',
          border: 'solid',
          borderColor: '#000000',
          borderWidth: 1,
        },
        {
          id: 'b0c1d2e3-cb1c-4b68-8e9d-b658b189abe7',
          t: 11.5,
          text: 'crafty',
          at: {
            x: 400,
            y: 300,
          },
          width: 200,
          shape: 'speech',
          tail: false,
          font: 'crafty-girls',
          fontSize: 30,
          color: '#000000',
          fill: '#ffffff',
          border: 'solid',
          borderColor: '#000000',
          borderWidth: 1,
        },
        {
          id: 'c1d2e3f4-dc2d-4c79-9fae-c769c29abcf8',
          t: 12,
          text: 'The end',
          at: {
            x: 1024,
            y: 576,
          },
          width: 600,
          shape: 'caption',
          tail: false,
          font: 'fondamento',
          fontSize: 64,
          color: '#000000',
          fill: '#ffffff',
          border: 'none',
          borderColor: '#000000',
          borderWidth: 0,
        },
      ],
      camera: {
        start: { x: 1024, y: 576, zoom: 1.5 },
        entries: [
          {
            id: 'e1a2b3c4-0a1b-4c2d-8e3f-4a5b6c7d8e01',
            t: 1,
            to: { x: 800, y: 500, zoom: 2 },
          },
          {
            id: 'e1a2b3c4-0a1b-4c2d-8e3f-4a5b6c7d8e02',
            t: 2,
            to: { x: 1200, y: 500, zoom: 2 },
            length: 2,
            easing: 'linear',
          },
          {
            id: 'e1a2b3c4-0a1b-4c2d-8e3f-4a5b6c7d8e03',
            t: 4.5,
            to: { x: 1200, y: 600, zoom: 3 },
            length: 1.5,
            easing: 'ease-in',
          },
          {
            id: 'e1a2b3c4-0a1b-4c2d-8e3f-4a5b6c7d8e04',
            t: 6.5,
            to: { x: 900, y: 650, zoom: 2.5 },
            length: 2,
            easing: 'ease-out',
          },
          {
            id: 'e1a2b3c4-0a1b-4c2d-8e3f-4a5b6c7d8e05',
            t: 9,
            to: { x: 1024, y: 576, zoom: 1 },
            length: 3,
            easing: 'ease-in-out',
          },
        ],
      },
      length: 14,
      seed: 3_141_592_653,
      sky: {
        look: { kind: 'preset', id: 'blue' },
        sun: true,
        start: 17.5,
        changes: [
          {
            id: 'f1a2b3c4-1b2c-4d3e-8f4a-5b6c7d8e9f10',
            t: 2,
            length: 6,
            to: 21,
            easing: 'linear',
          },
          {
            id: 'a2b3c4d5-2c3d-4e4f-9a5b-6c7d8e9f0a21',
            t: 10,
            length: 0,
            to: 30,
          },
        ],
      },
      weather: {
        start: {
          clouds: 0.5,
          cloudDark: 0.2,
          wind: -0.4,
          rain: 0,
          snow: 0.1,
          mist: 0.3,
        },
        changes: [
          {
            id: 'b3c4d5e6-3d4e-4f5a-8b6c-7d8e9f0a1b32',
            t: 4,
            length: 3,
            to: { rain: 0.8, clouds: 1, cloudDark: 0.7 },
            easing: 'ease-in',
          },
          {
            id: 'c4d5e6f7-4e5f-4a6b-9c7d-8e9f0a1b2c43',
            t: 9,
            length: 2,
            to: { wind: 0.6, snow: 0, mist: 0 },
          },
        ],
      },
    },
    {
      id: 'd2e3f4a5-ed3e-4d8a-8abf-d87ad3abcd09',
      background: null,
      actors: [],
      sky: {
        look: { kind: 'gradient', top: '#203060', bottom: '#f0a070' },
        sun: false,
        changes: [],
      },
      weather: { changes: [] },
    },
    {
      id: 'e3f4a5b6-fe4f-4e9b-9bc0-e98be4bcde10',
      background: 'adventure/harbor',
      actors: [],
      sky: { look: { kind: 'space' }, changes: [] },
    },
    {
      id: 'f4a5b6c7-0f5a-4fac-8cd1-f09cf5cdef21',
      background: 'sunny/farm',
      actors: [],
      sky: { look: { kind: 'preset', id: 'peach' }, changes: [] },
    },
    {
      id: 'a5b6c7d8-1a6b-4abd-9de2-a1ad06def032',
      background: 'sunny/village',
      actors: [],
      sky: { look: { kind: 'preset', id: 'pale' }, changes: [] },
    },
    {
      id: 'b6c7d8e9-2b7c-4bce-8ef3-b2be17ef0143',
      background: 'sunny/meadow',
      actors: [],
      sky: { look: { kind: 'preset', id: 'lilac' }, changes: [] },
    },
  ],
} satisfies CartoonContent;
