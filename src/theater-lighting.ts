import type {Point} from './blockout'

/** Meter-scale opera house. Light the scenery; painted actors are unlit. */
export const THEATER_ENVIRONMENT={
 sky:[.19,.17,.23] as Point,horizon:[.24,.20,.25] as Point,ground:[.12,.10,.15] as Point,
 fog:'#191522',fogDensity:.00025,sunIntensity:.35,time:43200,
}
export interface TheaterSpot {id:string;position:Point;target:Point;color:string;intensity:number;range:number;innerAngle:number;outerAngle:number}
// The front bridge keeps the four stage fixtures within the native 160 m
// light-culling radius of the throne. Gallery lights serve nearby visitors.
export const THEATER_SPOTS:TheaterSpot[]=[
 {id:'mask-left',position:[224,167,214],target:[246,144,303],color:'#ffca91',intensity:15000,range:145,innerAngle:18,outerAngle:40},
 {id:'mask-right',position:[288,167,214],target:[266,144,303],color:'#ffe0b2',intensity:12000,range:145,innerAngle:18,outerAngle:40},
 {id:'proscenium-left',position:[178,177,207],target:[134,198,309],color:'#ffc078',intensity:25000,range:165,innerAngle:14,outerAngle:34},
 {id:'proscenium-right',position:[334,177,207],target:[378,198,309],color:'#ffc078',intensity:25000,range:165,innerAngle:14,outerAngle:34},
 {id:'gallery-west',position:[120,146,200],target:[86,154,260],color:'#9fb6ee',intensity:12000,range:100,innerAngle:18,outerAngle:48},
 {id:'gallery-east',position:[392,146,200],target:[426,154,260],color:'#9fb6ee',intensity:12000,range:100,innerAngle:18,outerAngle:48},
]
